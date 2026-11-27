import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { DownloadRecord } from './shared.js';
const dir = join(process.env.HOME || process.cwd(), 'Library', 'Application Support', 'Universal Video Downloader'); mkdirSync(dir, { recursive: true });
export const db = new Database(join(dir, 'history.db')); db.pragma('journal_mode = WAL'); db.exec('CREATE TABLE IF NOT EXISTS downloads (id TEXT PRIMARY KEY, url TEXT NOT NULL, title TEXT NOT NULL, format TEXT NOT NULL, quality TEXT NOT NULL, status TEXT NOT NULL, progress REAL NOT NULL, speed TEXT NOT NULL, eta TEXT NOT NULL, filePath TEXT, error TEXT, createdAt TEXT NOT NULL)');
export function history(): DownloadRecord[] { return db.prepare('SELECT * FROM downloads ORDER BY createdAt DESC LIMIT 100').all() as DownloadRecord[]; }
export function upsert(record: DownloadRecord) { db.prepare(`INSERT INTO downloads (id,url,title,format,quality,status,progress,speed,eta,filePath,error,createdAt) VALUES (@id,@url,@title,@format,@quality,@status,@progress,@speed,@eta,@filePath,@error,@createdAt) ON CONFLICT(id) DO UPDATE SET status=@status,progress=@progress,speed=@speed,eta=@eta,filePath=@filePath,error=@error`).run(record); }
