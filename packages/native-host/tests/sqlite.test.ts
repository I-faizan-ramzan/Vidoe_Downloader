import { describe, expect, it } from 'vitest';
import { db, history, upsert } from '../src/db.js';
describe('SQLite history operations', () => {
  it('upserts titles and nullable fields without losing progress', () => {
    const id = `test-${Date.now()}`; const record = { id, url: 'https://example.test/video', title: 'Before', format: 'mp4' as const, quality: 'best', status: 'downloading' as const, progress: 42, speed: '1MiB/s', eta: '00:10', createdAt: new Date().toISOString() };
    upsert(record); upsert({ ...record, title: 'After', status: 'complete', progress: 100, filePath: '/Users/test/Downloads/video.mp4' }); const found = history().find((item) => item.id === id); expect(found?.title).toBe('After'); expect(found?.progress).toBe(100); db.prepare('DELETE FROM downloads WHERE id = ?').run(id);
  });
});
