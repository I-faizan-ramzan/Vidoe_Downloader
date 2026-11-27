export type OutputFormat = 'mp4' | 'webm' | 'mkv' | 'audio';
export type DownloadStatus = 'queued' | 'downloading' | 'paused' | 'complete' | 'cancelled' | 'error';
export interface MediaCandidate { url: string; title?: string; thumbnail?: string; source: string; duration?: number; }
export interface DownloadOptions { url: string; format: OutputFormat; quality: string; outputDir?: string; }
export interface DownloadRecord { id: string; url: string; title: string; format: OutputFormat; quality: string; status: DownloadStatus; progress: number; speed: string; eta: string; filePath?: string; error?: string; createdAt: string; }
export type HostRequest = { type: 'probe'; url: string } | { type: 'download'; id: string; options: DownloadOptions } | { type: 'cancel'; id: string } | { type: 'pause'; id: string } | { type: 'resume'; id: string } | { type: 'history' };
