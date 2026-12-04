import type { DownloadRecord, MediaCandidate, OutputFormat, ProbeResult } from '../src/lib/types';

const HOST = 'com.uvd.native_host';
type QueueItem = { record: DownloadRecord; formatId?: string };
const queued: QueueItem[] = []; const active = new Map<string, { port: chrome.runtime.Port; item: QueueItem }>(); let concurrency = 2;
const browserJobs = new Map<number, DownloadRecord>(); let browserHistory: DownloadRecord[] = [];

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
async function persistBrowserHistory() {
  // Keep extension storage bounded. The native host retains the canonical
  // history for native downloads; Chrome storage only needs recent browser
  // routed/capture items and in-flight state.
  browserHistory = browserHistory.slice(0, 100);
  await chrome.storage.local.set({ browserHistory });
}
function browserRoutable(url: string, format: OutputFormat, quality: string, formatId?: string) { return !formatId && quality === 'best' && format !== 'audio' && /\.(mp4|webm|mkv)(?:$|[?#])/i.test(url); }
function browserCapture(url: string) { return /^blob:/i.test(url); }
async function startBrowserDownload(record: DownloadRecord) {
  record.status = 'downloading'; record.transport = 'browser';
  try {
    const downloadId = await chrome.downloads.download({ url: record.url, saveAs: false });
    record.browserDownloadId = downloadId; browserJobs.set(downloadId, record); await persistBrowserHistory(); emit({ type: 'download-progress', record });
  } catch (error) { record.status = 'error'; record.error = error instanceof Error ? error.message : String(error); await persistBrowserHistory(); emit({ type: 'download-error', record }); }
}
async function startBrowserCapture(record: DownloadRecord) {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs.find((item) => item.id !== undefined && /^https?:/i.test(item.url || ''));
  if (!tab?.id) throw new Error('Open the video page in the active tab before starting browser capture.');
  record.status = 'downloading'; record.transport = 'browser';
  await persistBrowserHistory(); emit({ type: 'download-progress', record });
  const response = await chrome.tabs.sendMessage(tab.id, { type: 'capture-media', url: record.url, id: record.id, filename: `Universal Downloader [${record.id}].webm` });
  if (!response?.ok) throw new Error(response?.error || 'Browser capture could not start.');
}
async function syncBrowserJob(downloadId: number, delta: chrome.downloads.DownloadDelta) {
  const record = browserJobs.get(downloadId) || browserHistory.find((item) => item.browserDownloadId === downloadId); if (!record) return;
  const downloadDelta = delta as chrome.downloads.DownloadDelta & { bytesReceived?: { current?: number }; totalBytes?: { current?: number } };
  if (downloadDelta.bytesReceived?.current !== undefined || downloadDelta.totalBytes?.current !== undefined) { const received = downloadDelta.bytesReceived?.current || 0; const total = downloadDelta.totalBytes?.current || 0; record.progress = total > 0 ? Math.min(99, received / total * 100) : record.progress; }
  if (delta.filename?.current) record.filePath = delta.filename.current;
  if (delta.state?.current === 'complete') { record.status = 'complete'; record.progress = 100; record.title = record.filePath?.split('/').pop()?.replace(/\.[^.]+$/, '') || 'Browser download'; emit({ type: 'download-complete', record }); }
  if (delta.state?.current === 'interrupted') { record.status = 'error'; record.error = delta.error?.current || 'Chrome download interrupted'; emit({ type: 'download-error', record }); }
  await persistBrowserHistory();
}
async function runNext() { while (active.size < concurrency && queued.length) { const item = queued.shift()!; void persistQueue(); const port = chrome.runtime.connectNative(HOST); active.set(item.record.id, { port, item }); port.onMessage.addListener((value: { type?: string; record?: DownloadRecord; error?: string }) => { if (value.type === 'progress' && value.record) { item.record = value.record; emit({ type: 'download-progress', record: value.record }); } else if (value.type === 'result' && value.record) { item.record = value.record; emit({ type: 'download-complete', record: value.record }); active.delete(item.record.id); port.disconnect(); void runNext(); } else if (value.type === 'error') { item.record.status = 'error'; item.record.error = value.error; emit({ type: 'download-error', record: item.record }); active.delete(item.record.id); port.disconnect(); void runNext(); } }); port.onDisconnect.addListener(() => { if (active.has(item.record.id)) { item.record.status = 'error'; item.record.error = chrome.runtime.lastError?.message || 'Native host disconnected'; emit({ type: 'download-error', record: item.record }); active.delete(item.record.id); void runNext(); } }); postNative(port, { type: 'download', id: item.record.id, options: { url: item.record.url, format: item.record.format, quality: item.record.quality, formatId: item.formatId } }, () => active.has(item.record.id)); } }
async function setConcurrency() { const value = await chrome.storage.local.get({ concurrency: 2 }); concurrency = Math.max(1, Math.min(4, Number(value.concurrency) || 2)); }

export default defineBackground(() => {
  void setConcurrency(); chrome.storage.local.get({ queuedDownloads: [], browserHistory: [] }).then((value) => { for (const item of value.queuedDownloads as QueueItem[]) queued.push(item); browserHistory = value.browserHistory as DownloadRecord[]; for (const record of browserHistory) if (record.browserDownloadId !== undefined && record.status !== 'complete' && record.status !== 'error') browserJobs.set(record.browserDownloadId, record); void runNext(); });
  chrome.downloads.onChanged.addListener((delta) => { void syncBrowserJob(delta.id, delta); });
  chrome.downloads.onCreated.addListener((item) => { const match = item.filename?.match(/Universal Downloader \[([0-9a-f-]+)\]\.webm$/i); if (!match) return; const record = browserHistory.find((candidate) => candidate.id === match[1]); if (!record) return; record.browserDownloadId = item.id; browserJobs.set(item.id, record); void persistBrowserHistory(); });
  chrome.runtime.onInstalled.addListener(() => {
    // Updates can re-run installation code. Remove the old item first so the
    // context menu never accumulates duplicate entries.
    new Promise<void>((resolve, reject) => chrome.contextMenus.removeAll(() => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message)); else resolve();
    })).then(() => chrome.contextMenus.create({ id: 'download-video', title: 'Download video with Universal Downloader', contexts: ['video'] })).catch((error: unknown) => console.error('Context menu setup failed', error));
  });
  chrome.contextMenus.onClicked.addListener((info, tab) => { if (info.menuItemId === 'download-video' && info.srcUrl) void enqueue(info.srcUrl, 'mp4', 'best'); else if (info.menuItemId === 'download-video' && tab?.id) chrome.tabs.sendMessage(tab.id, { type: 'scan-media' }); });
  chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => { if (changeInfo.status === 'complete') void chrome.action.setBadgeText({ text: '' }); });
  chrome.runtime.onMessage.addListener((message: { type?: string; url?: string; format?: OutputFormat; quality?: string; formatId?: string; id?: string; concurrency?: number; candidates?: MediaCandidate[]; progress?: number; error?: string }, _sender, sendResponse) => {
    if (message.type === 'media-detected') { const count = message.candidates?.length || 0; void chrome.storage.local.set({ detectedCandidates: message.candidates || [] }); void chrome.action.setBadgeText({ text: count ? String(Math.min(count, 99)) : '' }); void chrome.action.setBadgeBackgroundColor({ color: '#2f8248' }); return; }
    if (message.type === 'capture-progress' && message.id) { const record = browserHistory.find((item) => item.id === message.id); if (record) { record.progress = Math.max(record.progress, Math.min(99, Number(message.progress) || 0)); void persistBrowserHistory(); emit({ type: 'download-progress', record }); } return; }
    if (message.type === 'capture-complete' && message.id) { const record = browserHistory.find((item) => item.id === message.id); if (record && record.status !== 'error') { record.progress = 99; void persistBrowserHistory(); emit({ type: 'download-progress', record }); } return; }
    if (message.type === 'capture-error' && message.id) { const record = browserHistory.find((item) => item.id === message.id); if (record) { record.status = 'error'; record.error = message.error || 'Browser capture failed'; void persistBrowserHistory(); emit({ type: 'download-error', record }); } return; }
    if (message.type === 'detected') { chrome.storage.local.get({ detectedCandidates: [] }).then(sendResponse); return true; }
    if (message.type === 'set-concurrency' && message.concurrency) { concurrency = Math.max(1, Math.min(4, Number(message.concurrency) || 2)); void chrome.storage.local.set({ concurrency }); void runNext(); sendResponse({ concurrency }); return; }
    if (message.type === 'probe' && message.url) { nativeRequest({ type: 'probe', url: message.url }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'history') { nativeRequest({ type: 'history' }).then((value) => sendResponse([...browserHistory, ...(value as DownloadRecord[])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'settings') { nativeRequest({ type: 'settings' }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'choose-folder') { nativeRequest({ type: 'choose-folder' }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'open-folder') { nativeRequest({ type: 'open-folder' }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'open-item-folder' && message.id) { const browserItem = browserHistory.find((item) => item.id === message.id); if (browserItem?.browserDownloadId !== undefined) { chrome.downloads.show(browserItem.browserDownloadId); sendResponse({ ok: true }); return true; } nativeRequest({ type: 'open-item-folder', id: message.id }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'open-browser-item' && message.id) { const browserItem = browserHistory.find((item) => item.id === message.id); if (browserItem?.browserDownloadId !== undefined) { chrome.downloads.show(browserItem.browserDownloadId); sendResponse({ ok: true }); } else sendResponse({ type: 'error', error: 'Browser download not found' }); return true; }
    if (message.type === 'clear-history') { browserHistory = []; void persistBrowserHistory(); nativeRequest({ type: 'clear-history' }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (['cancel', 'pause', 'resume'].includes(message.type || '') && message.id) { const browserItem = browserHistory.find((item) => item.id === message.id); if (browserItem?.browserDownloadId !== undefined) { const callback = () => { const error = chrome.runtime.lastError; sendResponse(error ? { type: 'error', error: error.message } : { ok: true }); }; if (message.type === 'cancel') chrome.downloads.cancel(browserItem.browserDownloadId, callback); else if (message.type === 'pause') chrome.downloads.pause(browserItem.browserDownloadId, callback); else chrome.downloads.resume(browserItem.browserDownloadId, callback); return true; } nativeRequest({ type: message.type, id: message.id }).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    if (message.type === 'enqueue' && message.url && message.format && message.quality) { enqueue(message.url, message.format, message.quality, message.formatId).then(sendResponse).catch((e) => sendResponse({ type: 'error', error: e.message })); return true; }
    return undefined;
  });
});

async function enqueue(url: string, format: OutputFormat, quality: string, formatId?: string): Promise<DownloadRecord> {
  if (!/^https?:\/\/[^\s]+$/i.test(url) && !browserCapture(url)) throw new Error('Enter a valid HTTP(S) video URL.');
  if (!['mp4', 'webm', 'mkv', 'audio'].includes(format)) throw new Error('Unsupported output format.');
  if (!['best', '2160', '1440', '1080', '720', '480', '360'].includes(quality)) throw new Error('Unsupported quality selector.');
  const capture = browserCapture(url);
  const record: DownloadRecord = { id: crypto.randomUUID(), url, title: capture ? 'Browser capture' : browserRoutable(url, format, quality, formatId) ? 'Browser-routed media' : 'Queued download', format: capture ? 'webm' : format, quality, status: 'queued', progress: 0, speed: '', eta: '', transport: capture || browserRoutable(url, format, quality, formatId) ? 'browser' : 'native', createdAt: new Date().toISOString() };
  if (capture) { browserHistory.unshift(record); await persistBrowserHistory(); emit({ type: 'download-queued', record }); void startBrowserCapture(record).catch(async (error) => { record.status = 'error'; record.error = error instanceof Error ? error.message : String(error); await persistBrowserHistory(); emit({ type: 'download-error', record }); }); return record; }
  if (browserRoutable(url, format, quality, formatId)) { browserHistory.unshift(record); await persistBrowserHistory(); emit({ type: 'download-queued', record }); void startBrowserDownload(record); return record; }
  queued.push({ record, formatId }); await persistQueue(); emit({ type: 'download-queued', record }); void runNext(); return record;
}
