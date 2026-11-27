import { randomUUID } from 'node:crypto';
import type { DownloadRecord, HostRequest } from './shared.js';
import { history, upsert } from './db.js';
import { startProtocol } from './protocol.js';
import { download, probe } from './ytdlp.js';

const active = new Map<string, { cancel: () => void }>();
function base(id: string, request: Extract<HostRequest, { type: 'download' }>): DownloadRecord { return { id, url: request.options.url, title: 'Preparing download', format: request.options.format, quality: request.options.quality, status: 'queued', progress: 0, speed: '', eta: '', createdAt: new Date().toISOString() }; }
startProtocol(async (message, emit) => {
  const request = message as HostRequest;
  if (request.type === 'history') return history();
  if (request.type === 'probe') return probe(request.url);
  if (request.type === 'cancel') { active.get(request.id)?.cancel(); return { ok: true }; }
  if (request.type === 'pause' || request.type === 'resume') return { ok: false, reason: 'Pause/resume depends on yt-dlp source support; restart is not exposed as a false guarantee.' };
  if (request.type === 'download') {
    const record = base(request.id || randomUUID(), request); record.status = 'downloading'; upsert(record);
    const task = download(record.id, request.options, (progress) => { Object.assign(record, progress); upsert(record); emit({ type: 'progress', record }); });
    active.set(record.id, { cancel: () => undefined });
    try { const result = await task; record.status = 'complete'; record.progress = 100; record.title = result.title; record.filePath = result.filePath; upsert(record); return { type: 'result', record }; } catch (error) { record.status = 'error'; record.error = error instanceof Error ? error.message : String(error); upsert(record); throw error; } finally { active.delete(record.id); }
  }
  throw new Error('Unknown request');
});
