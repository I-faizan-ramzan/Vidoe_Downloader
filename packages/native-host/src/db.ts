import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { downloadsDir } from './ytdlp.js';
import type { DownloadRecord } from './shared.js';
const dir = join(process.env.HOME || process.cwd(), 'Library', 'Application Support', 'Universal Video Downloader'); mkdirSync(dir, { recursive: true });
export const db = new Database(join(dir, 'history.db'), { timeout: 5000 }); db.pragma('journal_mode = WAL'); db.pragma('busy_timeout = 5000'); db.exec('CREATE TABLE IF NOT EXISTS downloads (id TEXT PRIMARY KEY, url TEXT NOT NULL, title TEXT NOT NULL, format TEXT NOT NULL, quality TEXT NOT NULL, status TEXT NOT NULL, progress REAL NOT NULL, speed TEXT NOT NULL, eta TEXT NOT NULL, filePath TEXT, error TEXT, createdAt TEXT NOT NULL); CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
db.prepare("UPDATE downloads SET status='error', error='Interrupted by previous host shutdown' WHERE status IN ('queued','downloading','paused')").run();
export function history(): DownloadRecord[] { return db.prepare('SELECT id,url,title,format,quality,status,progress,speed,eta,filePath,error,createdAt FROM downloads ORDER BY createdAt DESC LIMIT 100').all() as DownloadRecord[]; }
export function upsert(record: DownloadRecord) { db.prepare(`INSERT INTO downloads (id,url,title,format,quality,status,progress,speed,eta,filePath,error,createdAt) VALUES (@id,@url,@title,@format,@quality,@status,@progress,@speed,@eta,@filePath,@error,@createdAt) ON CONFLICT(id) DO UPDATE SET title=@title,status=@status,progress=@progress,speed=@speed,eta=@eta,filePath=@filePath,error=@error`).run({ ...record, filePath: record.filePath ?? null, error: record.error ?? null }); }
export function getDownloadPath() { return (db.prepare('SELECT value FROM settings WHERE key=?').get('downloadPath') as { value?: string } | undefined)?.value || downloadsDir; }
export function setDownloadPath(value: string) { db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run('downloadPath', value); }
export function getRecord(id: string) { return db.prepare('SELECT id,url,title,format,quality,status,progress,speed,eta,filePath,error,createdAt FROM downloads WHERE id=?').get(id) as DownloadRecord | undefined; }
export function clearHistory() { db.prepare('DELETE FROM downloads').run(); }
