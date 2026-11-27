import type { DownloadRecord, MediaCandidate, OutputFormat, ProbeResult } from './types';
function unwrap<T>(value: unknown): T { if (value && typeof value === 'object' && 'type' in value && (value as { type?: string }).type === 'error') throw new Error(String((value as { error?: string }).error || 'Native host error')); return value as T; }
export const isDirectMediaUrl = (url: string) => /\.(mp4|webm|mkv|m3u8|mpd)(?:$|\?)/i.test(url);
export const isBrowserCaptureUrl = (url: string) => /^blob:/i.test(url);
export function candidateFromVideo(video: HTMLVideoElement): MediaCandidate { return { url: video.currentSrc || video.src, title: document.title, source: location.hostname, duration: Number.isFinite(video.duration) ? video.duration : undefined }; }
export const probe = (url: string) => chrome.runtime.sendMessage({ type: 'probe', url }).then((value) => unwrap<ProbeResult>(value));
export const getHistory = () => chrome.runtime.sendMessage({ type: 'history' }).then((value) => unwrap<DownloadRecord[]>(value)).then((value) => Array.isArray(value) ? value : []);
export const enqueueDownload = (url: string, format: OutputFormat, quality: string, formatId?: string) => chrome.runtime.sendMessage({ type: 'enqueue', url, format, quality, formatId }).then((value) => unwrap<DownloadRecord>(value));
export const getDetectedCandidates = () => chrome.runtime.sendMessage({ type: 'detected' }).then((value) => unwrap<{ detectedCandidates: MediaCandidate[] }>(value)).then((value) => ({ detectedCandidates: Array.isArray(value?.detectedCandidates) ? value.detectedCandidates : [] }));
export const setConcurrency = (concurrency: number) => chrome.runtime.sendMessage({ type: 'set-concurrency', concurrency });
export const cancelDownload = (id: string) => chrome.runtime.sendMessage({ type: 'cancel', id });
export const pauseDownload = (id: string) => chrome.runtime.sendMessage({ type: 'pause', id });
export const resumeDownload = (id: string) => chrome.runtime.sendMessage({ type: 'resume', id });
export const openDownloadsFolder = () => chrome.runtime.sendMessage({ type: 'open-folder' }).then((value) => unwrap<{ ok: true; path: string }>(value));
export const getSettings = () => chrome.runtime.sendMessage({ type: 'settings' }).then((value) => unwrap<{ downloadPath: string }>(value));
export const chooseDownloadFolder = () => chrome.runtime.sendMessage({ type: 'choose-folder' }).then((value) => unwrap<{ ok: true; path: string }>(value));
export const openItemFolder = (id: string) => chrome.runtime.sendMessage({ type: 'open-item-folder', id }).then((value) => unwrap<{ ok: true; path: string }>(value));
export const openBrowserItem = (id: string) => chrome.runtime.sendMessage({ type: 'open-browser-item', id }).then((value) => unwrap<{ ok: true }>(value));
export const clearDownloadHistory = () => chrome.runtime.sendMessage({ type: 'clear-history' }).then((value) => unwrap<{ ok: true }>(value));
