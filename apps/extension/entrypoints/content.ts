export default defineContentScript({ matches: ['<all_urls>'], runAt: 'document_idle', main() {
  const scan = () => {
    const videos = Array.from(document.querySelectorAll('video'));
    const direct = videos.map((video) => ({ url: video.currentSrc || video.src, title: document.title, source: location.hostname, duration: Number.isFinite(video.duration) ? video.duration : undefined }))
      .filter((item) => /^https?:\/\//i.test(item.url) || /^blob:/i.test(item.url));
    const page = /^https?:\/\//i.test(location.href) && videos.length ? [{ url: location.href, title: document.title, source: location.hostname }] : [];
    return [...new Map([...page, ...direct].map((item) => [item.url, item])).values()];
  };
  const capture = async (message: { url?: string; id?: string; filename?: string }) => {
    const video = Array.from(document.querySelectorAll('video')).find((item) => (item.currentSrc || item.src) === message.url);
    if (!video) throw new Error('The detected video is no longer available on this page.');
    if (!/^blob:/i.test(video.currentSrc || video.src)) throw new Error('This video is no longer a browser-only media stream.');
    if (video.paused) throw new Error('Start playback in the page before browser capture.');
    const captureStream = (video as HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream }).captureStream || (video as HTMLVideoElement & { mozCaptureStream?: () => MediaStream }).mozCaptureStream;
    if (!captureStream) throw new Error('This browser cannot capture the video stream.');
    if (!('MediaRecorder' in window)) throw new Error('This browser does not support WebM capture.');
    const stream = captureStream.call(video);
    const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
    const progressTimer = window.setInterval(() => { if (message.id) chrome.runtime.sendMessage({ type: 'capture-progress', id: message.id, progress: duration ? Math.min(99, video.currentTime / duration * 100) : 0 }).catch(() => undefined); }, 500);
    await new Promise<void>((resolve, reject) => {
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => reject(new Error('The browser capture failed while recording the video.'));
      recorder.onstop = () => resolve();
      recorder.start(1000);
      const stop = () => { if (recorder.state !== 'inactive') recorder.stop(); };
      video.addEventListener('ended', stop, { once: true });
      if (duration) window.setTimeout(stop, Math.ceil((duration - video.currentTime + 1) * 1000));
    }).finally(() => window.clearInterval(progressTimer));
    const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = objectUrl; anchor.download = message.filename || `Universal Downloader ${Date.now()}.webm`; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    if (message.id) chrome.runtime.sendMessage({ type: 'capture-complete', id: message.id }).catch(() => undefined);
  };
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'scan-media') { sendResponse(scan()); return; }
    if (message?.type === 'capture-media') { capture(message).then(() => sendResponse({ ok: true })).catch((error) => { if (message.id) chrome.runtime.sendMessage({ type: 'capture-error', id: message.id, error: error instanceof Error ? error.message : String(error) }).catch(() => undefined); sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }); }); return true; }
  });
  let last = 0; const observer = new MutationObserver(() => { if (Date.now() - last < 1000) return; last = Date.now(); chrome.runtime.sendMessage({ type: 'media-detected', candidates: scan() }).catch(() => undefined); }); observer.observe(document.documentElement, { childList: true, subtree: true });
  chrome.runtime.sendMessage({ type: 'media-detected', candidates: scan() }).catch(() => undefined);
} });
