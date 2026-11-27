import type { DownloadRecord, MediaCandidate, OutputFormat, ProbeResult } from './types';
export const isDirectMediaUrl = (url: string) => /\.(mp4|webm|mkv|m3u8|mpd)(?:$|\?)/i.test(url);
export function candidateFromVideo(video: HTMLVideoElement): MediaCandidate { return { url: video.currentSrc || video.src, title: document.title, source: location.hostname, duration: Number.isFinite(video.duration) ? video.duration : undefined }; }
export const probe = (url: string) => chrome.runtime.sendMessage({ type: 'probe', url }) as Promise<ProbeResult>;
export const getHistory = () => chrome.runtime.sendMessage({ type: 'history' }) as Promise<DownloadRecord[]>;
export const enqueueDownload = (url: string, format: OutputFormat, quality: string, formatId?: string) => chrome.runtime.sendMessage({ type: 'enqueue', url, format, quality, formatId }) as Promise<DownloadRecord>;
export const getDetectedCandidates = () => chrome.runtime.sendMessage({ type: 'detected' }) as Promise<{ detectedCandidates: MediaCandidate[] }>;
export const setConcurrency = (concurrency: number) => chrome.runtime.sendMessage({ type: 'set-concurrency', concurrency });
export const cancelDownload = (id: string) => chrome.runtime.sendMessage({ type: 'cancel', id });
export const pauseDownload = (id: string) => chrome.runtime.sendMessage({ type: 'pause', id });
export const resumeDownload = (id: string) => chrome.runtime.sendMessage({ type: 'resume', id });
