export default defineContentScript({ matches: ['<all_urls>'], runAt: 'document_idle', main() {
  const scan = () => { const videos = Array.from(document.querySelectorAll('video')); const direct = videos.map((video) => ({ url: video.currentSrc || video.src, title: document.title, source: location.hostname })).filter((item) => /^https?:\/\//i.test(item.url)); const page = /^https?:\/\//i.test(location.href) && videos.length ? [{ url: location.href, title: document.title, source: location.hostname }] : []; return [...new Map([...page, ...direct].map((item) => [item.url, item])).values()]; };
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => { if (message?.type === 'scan-media') { sendResponse(scan()); } });
  let last = 0; const observer = new MutationObserver(() => { if (Date.now() - last < 1000) return; last = Date.now(); chrome.runtime.sendMessage({ type: 'media-detected', candidates: scan() }).catch(() => undefined); }); observer.observe(document.documentElement, { childList: true, subtree: true });
  chrome.runtime.sendMessage({ type: 'media-detected', candidates: scan() }).catch(() => undefined);
} });
