import type { DownloadRecord, HostRequest } from './shared.js';
import { isHttpUrl, isValidId } from './shared.js';
import { clearHistory, getDownloadPath, getRecord, history, setDownloadPath, upsert } from './db.js';
import { startProtocol } from './protocol.js';
import { download, probe, type DownloadTask } from './ytdlp.js';
import { dirname, isAbsolute } from 'node:path';
import { existsSync, statSync } from 'node:fs';
import { chooseFolder, logFile, openPath, appendLog } from './platform.js';

function log(message: string, error?: unknown) {
  const detail = error instanceof Error ? `${error.message}\n${error.stack || ''}` : error ? String(error) : '';
  appendLog(logFile(), `${message}${detail ? ` ${detail}` : ''}`);
}
process.on('uncaughtException', (error) => { log('Uncaught exception', error); process.exit(1); });
process.on('unhandledRejection', (error) => { log('Unhandled rejection', error); process.exit(1); });
log('Native host started');

const active = new Map<string, DownloadTask>();
function assertRequest(value: unknown): asserts value is HostRequest {
  if (!value || typeof value !== 'object' || !('type' in value)) throw new Error('Malformed native request');
  const request = value as Record<string, unknown>;
  if (!['probe', 'download', 'cancel', 'pause', 'resume', 'history', 'settings', 'choose-folder', 'open-folder', 'open-item-folder', 'clear-history'].includes(String(request.type))) throw new Error('Unknown native request');
  if (request.type === 'probe' && !isHttpUrl(request.url)) throw new Error('Probe URL must be HTTP(S)');
  if (['cancel', 'pause', 'resume'].includes(String(request.type)) && !isValidId(request.id)) throw new Error('Invalid download ID');
  if (request.type === 'open-item-folder' && !isValidId(request.id)) throw new Error('Invalid download ID');
  if (request.type === 'download') { if (!isValidId(request.id)) throw new Error('Invalid download ID'); if (!request.options || typeof request.options !== 'object') throw new Error('Missing download options'); }
}
function base(request: Extract<HostRequest, { type: 'download' }>): DownloadRecord { return { id: request.id, url: request.options.url, title: 'Preparing download', format: request.options.format, quality: request.options.quality, status: 'queued', progress: 0, speed: '', eta: '', createdAt: new Date().toISOString() }; }

startProtocol(async (message, emit) => {
  log(`Request received: ${JSON.stringify(message)}`);
  assertRequest(message);
  if (message.type === 'history') return history();
  if (message.type === 'settings') return { downloadPath: getDownloadPath() };
  if (message.type === 'clear-history') { clearHistory(); return { ok: true }; }
  if (message.type === 'choose-folder') { const result = chooseFolder(); setDownloadPath(result.path); return result; }
  if (message.type === 'open-folder') {
    const path = getDownloadPath(); openPath(path); return { ok: true, path };
  }
  if (message.type === 'open-item-folder') {
    const record = getRecord(message.id);
    if (!record?.filePath || !isAbsolute(record.filePath) || !existsSync(record.filePath)) throw new Error('Downloaded file is no longer available');
    if (!existsSync(dirname(record.filePath)) || !statSync(dirname(record.filePath)).isDirectory()) throw new Error('Download folder is unavailable');
    openPath(record.filePath, true); return { ok: true, path: dirname(record.filePath) };
  }
  if (message.type === 'probe') return probe(message.url);
  if (message.type === 'cancel' || message.type === 'pause' || message.type === 'resume') { const task = active.get(message.id); if (!task) return { ok: false, reason: 'Download is not active' }; if (message.type === 'cancel') task.cancel(); if (message.type === 'pause') task.pause(); if (message.type === 'resume') task.resume(); return { ok: true }; }
  const record = base(message); upsert(record); const task = download(record.id, { ...message.options, outputDir: getDownloadPath() }, (progress) => { Object.assign(record, progress); upsert(record); emit({ type: 'progress', record }); }); active.set(record.id, task); record.status = 'downloading'; upsert(record);
  try { const result = await task.promise; record.status = 'complete'; record.progress = 100; record.title = result.title; record.filePath = result.filePath; upsert(record); log(`Download complete: ${record.id}`); return { type: 'result', record }; }
  catch (error) { const text = error instanceof Error ? error.message : String(error); record.status = text === 'Download cancelled' ? 'cancelled' : 'error'; record.error = text; upsert(record); log(`Download failed: ${record.id}`, error); throw error; }
  finally { active.delete(record.id); }
});
