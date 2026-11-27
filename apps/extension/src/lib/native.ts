import type { DownloadRecord, MediaCandidate, OutputFormat, ProbeResult } from './types';

const HOST = 'com.uvd.native_host';
type EventMessage = { type: 'progress'; record: DownloadRecord } | { type: 'result'; result: ProbeResult } | { type: 'error'; id?: string; error: string };

export function sendHost<T>(message: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    const port = chrome.runtime.connectNative(HOST);
    const timer = setTimeout(() => { port.disconnect(); reject(new Error('Native host timed out')); }, 30_000);
    port.onMessage.addListener((value: EventMessage | T) => {
      if ((value as EventMessage).type === 'error') { clearTimeout(timer); port.disconnect(); reject(new Error((value as EventMessage & { error: string }).error)); return; }
      clearTimeout(timer); port.disconnect(); resolve(value as T);
    });
    port.onDisconnect.addListener(() => { if (chrome.runtime.lastError) { clearTimeout(timer); reject(new Error(chrome.runtime.lastError.message)); } });
    port.postMessage(message);
  });
}

export const probe = (url: string) => sendHost<ProbeResult>({ type: 'probe', url });
export function startDownload(id: string, url: string, format: OutputFormat, quality: string, onProgress?: (record: DownloadRecord) => void): Promise<DownloadRecord> {
  return new Promise((resolve, reject) => { const port = chrome.runtime.connectNative(HOST); const timer = setTimeout(() => { port.disconnect(); reject(new Error('Native host timed out')); }, 24 * 60 * 60 * 1000); port.onMessage.addListener((value: EventMessage | { type: 'result'; record: DownloadRecord }) => { if (value.type === 'progress') { onProgress?.(value.record); return; } if (value.type === 'error') { clearTimeout(timer); port.disconnect(); reject(new Error(value.error)); return; } if (value.type === 'result' && 'record' in value) { clearTimeout(timer); port.disconnect(); resolve(value.record); } }); port.onDisconnect.addListener(() => { if (chrome.runtime.lastError) { clearTimeout(timer); reject(new Error(chrome.runtime.lastError.message)); } }); port.postMessage({ type: 'download', id, options: { url, format, quality } }); });
}
export const getHistory = () => sendHost<DownloadRecord[]>({ type: 'history' });
export const isDirectMediaUrl = (url: string) => /\.(mp4|webm|mkv|m3u8|mpd)(?:$|\?)/i.test(url);
export function candidateFromVideo(video: HTMLVideoElement): MediaCandidate { return { url: video.currentSrc || video.src, title: document.title, source: location.hostname, duration: Number.isFinite(video.duration) ? video.duration : undefined }; }
