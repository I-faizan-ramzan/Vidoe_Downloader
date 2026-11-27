import type { DownloadRecord, MediaCandidate, OutputFormat, ProbeResult } from '../src/lib/types';

const HOST = 'com.uvd.native_host';
type QueueItem = { record: DownloadRecord; formatId?: string };
const queued: QueueItem[] = []; const active = new Map<string, { port: chrome.runtime.Port; item: QueueItem }>(); let concurrency = 2;

function emit(message: unknown) { chrome.runtime.sendMessage(message).catch(() => undefined); }
function postNative(port: chrome.runtime.Port, request: unknown, isActive = () => true) {
  setTimeout(() => {
    if (!isActive()) return;
    try { port.postMessage(request); } catch (error) { console.error('Native request failed before send', error); }
  }, 75);
}
function nativeRequest(request: unknown, onProgress?: (record: DownloadRecord) => void): Promise<unknown> {
  return new Promise((resolve, reject) => { const port = chrome.runtime.connectNative(HOST); let done = false; const finish = (fn: () => void) => { if (done) return; done = true; port.disconnect(); fn(); }; port.onMessage.addListener((value: { type?: string; record?: DownloadRecord; error?: string }) => { if (value.type === 'progress' && value.record) { onProgress?.(value.record); return; } if (value.type === 'error') finish(() => reject(new Error(value.error || 'Native host error'))); else finish(() => resolve(value)); }); port.onDisconnect.addListener(() => { if (!done) finish(() => reject(new Error(chrome.runtime.lastError?.message || 'Native host disconnected'))); }); postNative(port, request, () => !done); });
}
async function persistQueue() { await chrome.storage.local.set({ queuedDownloads: queued }); }
async function runNext() { while (active.size < concurrency && queued.length) { const item = queued.shift()!; void persistQueue(); const port = chrome.runtime.connectNative(HOST); active.set(item.record.id, { port, item }); port.onMessage.addListener((value: { type?: string; record?: DownloadRecord; error?: string }) => { if (value.type === 'progress' && value.record) { item.record = value.record; emit({ type: 'download-progress', record: value.record }); } else if (value.type === 'result' && value.record) { item.record = value.record; emit({ type: 'download-complete', record: value.record }); active.delete(item.record.id); port.disconnect(); void runNext(); } else if (value.type === 'error') { item.record.status = 'error'; item.record.error = value.error; emit({ type: 'download-error', record: item.record }); active.delete(item.record.id); port.disconnect(); void runNext(); } }); port.onDisconnect.addListener(() => { if (active.has(item.record.id)) { item.record.status = 'error'; item.record.error = chrome.runtime.lastError?.message || 'Native host disconnected'; emit({ type: 'download-error', record: item.record }); active.delete(item.record.id); void runNext(); } }); postNative(port, { type: 'download', id: item.record.id, options: { url: item.record.url, format: item.record.format, quality: item.record.quality, formatId: item.formatId } }, () => active.has(item.record.id)); } }
async function setConcurrency() { const value = await chrome.storage.local.get({ concurrency: 2 }); concurrency = Math.max(1, Math.min(4, Number(value.concurrency) || 2)); }

export default defineBackground(() => {
  void setConcurrency(); chrome.storage.local.get({ queuedDownloads: [] }).then((value) => { for (const item of value.queuedDownloads as QueueItem[]) queued.push(item); void runNext(); });
  chrome.runtime.onInstalled.addListener(() => { chrome.contextMenus.create({ id: 'download-video', title: 'Download video with Universal Downloader', contexts: ['video'] }); });
  chrome.contextMenus.onClicked.addListener((info, tab) => { if (info.menuItemId === 'download-video' && info.srcUrl) void enqueue(info.srcUrl, 'mp4', 'best'); else if (info.menuItemId === 'download-video' && tab?.id) chrome.tabs.sendMessage(tab.id, { type: 'scan-media' }); });
  chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => { if (changeInfo.status === 'complete') void chrome.action.setBadgeText({ text: '' }); });
  chrome.runtime.onMessage.addListener((message: { type?: string; url?: string; format?: OutputFormat; quality?: string; formatId?: string; id?: string; concurrency?: number; candidates?: MediaCandidate[] }, _sender, sendResponse) => {
    if (message.type === 'media-detected') { const count = message.candidates?.length || 0; void chrome.storage.local.set({ detectedCandidates: message.candidates || [] }); void chrome.action.setBadgeText({ text: count ? String(Math.min(count, 99)) : '' }); void chrome.action.setBadgeBackgroundColor({ color: '#2f8248' }); return; }
    if (message.type === 'detected') { chrome.storage.local.get({ detectedCandidates: [] }).then(sendResponse); return true; }
    if (message.type === 'set-concurrency' && message.concurrency) { concurrency = Math.max(1, Math.min(4, Number(message.concurrency) || 2)); void chrome.storage.local.set({ concurrency }); void runNext(); sendResponse({ concurrency }); return; }
    if (message.type === 'probe' && message.url) { nativeRequest({ type: 'probe', url: message.url }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'history') { nativeRequest({ type: 'history' }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'settings') { nativeRequest({ type: 'settings' }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'choose-folder') { nativeRequest({ type: 'choose-folder' }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'open-folder') { nativeRequest({ type: 'open-folder' }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'open-item-folder' && message.id) { nativeRequest({ type: 'open-item-folder', id: message.id }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'clear-history') { nativeRequest({ type: 'clear-history' }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'enqueue' && message.url && message.format && message.quality) { enqueue(message.url, message.format, message.quality, message.formatId).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (['cancel', 'pause', 'resume'].includes(message.type || '') && message.id) { nativeRequest({ type: message.type, id: message.id }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    return undefined;
  });
});

async function enqueue(url: string, format: OutputFormat, quality: string, formatId?: string): Promise<DownloadRecord> {
  const record: DownloadRecord = { id: crypto.randomUUID(), url, title: 'Queued download', format, quality, status: 'queued', progress: 0, speed: '', eta: '', createdAt: new Date().toISOString() };
  queued.push({ record, formatId }); await persistQueue(); emit({ type: 'download-queued', record }); void runNext(); return record;
}
