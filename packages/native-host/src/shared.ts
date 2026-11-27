export type OutputFormat = 'mp4' | 'webm' | 'mkv' | 'audio';
export type DownloadStatus = 'queued' | 'downloading' | 'paused' | 'complete' | 'cancelled' | 'error';
export interface DownloadOptions { url: string; format: OutputFormat; quality: string; formatId?: string; outputDir?: string; }
export interface DownloadRecord { id: string; url: string; title: string; format: OutputFormat; quality: string; status: DownloadStatus; progress: number; speed: string; eta: string; filePath?: string; error?: string; createdAt: string; }
export type HostRequest = { type: 'probe'; url: string } | { type: 'download'; id: string; options: DownloadOptions } | { type: 'cancel'; id: string } | { type: 'pause'; id: string } | { type: 'resume'; id: string } | { type: 'history' } | { type: 'settings' } | { type: 'choose-folder' } | { type: 'open-folder' } | { type: 'open-item-folder'; id: string } | { type: 'clear-history' };
export const FORMATS = ['mp4', 'webm', 'mkv', 'audio'] as const;
export const QUALITY_VALUES = ['best', '2160', '1440', '1080', '720', '480', '360'] as const;
export const isValidId = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(value);
export const isHttpUrl = (value: unknown): value is string => typeof value === 'string' && /^https?:\/\/[^\s]+$/i.test(value);
