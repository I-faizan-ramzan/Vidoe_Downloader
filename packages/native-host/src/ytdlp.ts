import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import type { DownloadOptions } from './shared.js';
import { FORMATS, QUALITY_VALUES, isHttpUrl } from './shared.js';
import { downloadsDir as platformDownloadsDir } from './platform.js';

const binary = process.env.YTDLP_PATH || 'yt-dlp';
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
export const downloadsDir = platformDownloadsDir();
const idPart = /^[a-zA-Z0-9_-]{8,80}$/;
const formatIdPart = /^[a-zA-Z0-9._+-]{1,120}$/;
export type Progress = { progress: number; speed: string; eta: string; phase: 'downloading' | 'processing' };
export type DownloadTask = { promise: Promise<{ filePath: string; title: string }>; cancel: () => void; pause: () => void; resume: () => void };
function readableYtdlpError(text: string, code: number | null, signal: NodeJS.Signals | null) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const useful = lines.filter((line) => /^(ERROR:|WARNING:)|unable to|failed to|could not|DNS|proxy|timed out|forbidden|geo/i.test(line));
  const detail = (useful.length ? useful : lines).slice(-3).join(' ');
  if (/DNS server refused|Could not resolve host|Name or service not known/i.test(detail)) return 'Network DNS lookup failed. Check that the VPN is connected at the macOS/system level; browser-only VPN extensions are not available to the native downloader.';
  if (/proxy|timed out|connection refused/i.test(detail)) return `Network connection failed: ${detail}`;
  return detail || (signal ? `yt-dlp terminated by ${signal}` : `yt-dlp exited with ${code}`);
}

function assertOptions(id: string, options: DownloadOptions) {
  if (!idPart.test(id)) throw new Error('Invalid download ID');
  if (!isHttpUrl(options.url)) throw new Error('Only HTTP(S) URLs are accepted');
  if (!FORMATS.includes(options.format)) throw new Error('Unsupported output format');
  if (!QUALITY_VALUES.includes(options.quality as never)) throw new Error('Unsupported quality selector');
  if (options.formatId && !formatIdPart.test(options.formatId)) throw new Error('Invalid yt-dlp format ID');
  if (options.outputDir && (!existsSync(resolve(options.outputDir)) || !statSync(resolve(options.outputDir)).isDirectory())) throw new Error('Output path must be an existing folder');
}
function run(args: string[]): Promise<string> { return new Promise((resolveRun, reject) => { const child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; let err = ''; child.stdout.on('data', (d) => out += d); child.stderr.on('data', (d) => err += d); child.on('error', reject); child.on('close', (code) => code === 0 ? resolveRun(out) : reject(new Error(err.trim() || `yt-dlp exited with ${code}`))); }); }
export async function probe(url: string) {
  if (!isHttpUrl(url)) throw new Error('Only HTTP(S) URLs are accepted');
  const raw = await run(['--no-playlist', '--dump-single-json', '--no-warnings', url]);
  const data = JSON.parse(raw) as { title?: string; thumbnail?: string; duration?: number; formats?: Array<{ format_id: string; format_note?: string; resolution?: string; ext: string; acodec?: string; vcodec?: string; filesize?: number }> };
  return { title: data.title || 'Untitled video', thumbnail: data.thumbnail, duration: data.duration, formats: (data.formats || []).filter((f) => f.vcodec !== 'none' || f.acodec !== 'none').slice(-80).map((f) => ({ formatId: f.format_id, label: f.resolution || f.format_note || f.format_id, ext: f.ext, hasAudio: f.acodec !== 'none', hasVideo: f.vcodec !== 'none', size: f.filesize })) };
}
function parseProgress(buffer: string, onProgress: (value: Progress) => void) {
  const match = buffer.match(/(\d+(?:\.\d+)?)%.*?(?:at\s+([^\s]+))?.*?(?:ETA\s+([^\s]+))?/i);
  if (match) onProgress({ progress: Math.min(100, Number(match[1])), speed: match[2] || '', eta: match[3] || '', phase: /merg|post-process|convert|extract/i.test(buffer) ? 'processing' : 'downloading' });
}
export function download(id: string, options: DownloadOptions, onProgress: (value: Progress) => void): DownloadTask {
  assertOptions(id, options);
  let child: ChildProcess | undefined; let settled = false; let buffer = ''; let stderrText = ''; let title = 'Downloaded video'; let finalPath = ''; let fail: (error: Error) => void = () => undefined;
  const promise = new Promise<{ filePath: string; title: string }>((resolvePromise, reject) => {
    const selector = options.formatId ? options.formatId : options.format === 'audio' ? 'bestaudio/best' : options.quality === 'best' ? 'bestvideo*+bestaudio/best' : `bestvideo[height<=${options.quality}]+bestaudio/best`;
    const outputDir = resolve(options.outputDir || downloadsDir);
    const args = ['--no-playlist', '--newline', '--progress', '--progress-delta', '1', '--continue', '--restrict-filenames', '--paths', outputDir, '--output', '%(title)s [%(id)s].%(ext)s', '--print', 'after_move:filepath', '--print', 'title', '-f', selector];
    if (existsSync(ffmpeg)) args.push('--ffmpeg-location', ffmpeg);
    if (options.format === 'audio') args.push('-x', '--audio-format', 'mp3', '--audio-quality', '0'); else args.push('--merge-output-format', options.format);
    args.push(options.url);
    child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const consume = (chunk: Buffer) => { buffer += chunk.toString(); const lines = buffer.split(/\r?\n/); buffer = lines.pop() || ''; for (const line of lines) { if (/^\[download\]/i.test(line)) parseProgress(line, onProgress); const pathLine = line.match(/^\/.*\.(?:mp4|webm|mkv|mp3|m4a|opus)$/i); if (pathLine) finalPath = pathLine[0].trim(); if (line.trim() && !/^\[/.test(line) && !line.includes('%') && !finalPath) title = line.trim(); } };
    child.stdout!.on('data', consume); child.stderr!.on('data', (chunk: Buffer) => { stderrText += chunk.toString(); consume(chunk); }); child.on('error', rejectPromise); child.on('close', (code, signal) => { if (settled) return; if (code === 0) { settled = true; resolvePromise({ filePath: finalPath || outputDir, title }); } else rejectPromise(new Error(readableYtdlpError(stderrText, code, signal))); });
    function rejectPromise(error: Error) { if (!settled) { settled = true; reject(error); } }
    fail = rejectPromise;
  });
  return { promise, cancel: () => { if (child && !child.killed) { child.kill('SIGTERM'); fail(new Error('Download cancelled')); } }, pause: () => { child?.kill('SIGSTOP'); }, resume: () => { child?.kill('SIGCONT'); } };
}
