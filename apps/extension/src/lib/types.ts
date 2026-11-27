export type OutputFormat = 'mp4' | 'webm' | 'mkv' | 'audio';
export type DownloadStatus = 'queued' | 'downloading' | 'paused' | 'complete' | 'cancelled' | 'error';
export interface MediaCandidate { url: string; title?: string; thumbnail?: string; source: string; duration?: number; }
export interface DownloadRecord { id: string; url: string; title: string; format: OutputFormat; quality: string; status: DownloadStatus; progress: number; speed: string; eta: string; phase?: 'downloading' | 'processing'; filePath?: string; browserDownloadId?: number; transport?: 'native' | 'browser'; error?: string; createdAt: string; }
export interface ProbeResult { title: string; thumbnail?: string; duration?: number; formats: Array<{ formatId: string; label: string; ext: string; hasAudio: boolean; hasVideo: boolean; size?: number }>; }
export interface MediaCandidate { url: string; title?: string; source: string; duration?: number; }
