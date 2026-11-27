import { describe, expect, it } from 'vitest';
import { encodeMessage } from '../src/protocol.js';
import { download } from '../src/ytdlp.js';
describe('native request safety', () => {
  it('frames actual JSON with a little-endian byte length', () => { const frame = encodeMessage({ type: 'history' }); expect(frame.readUInt32LE(0)).toBe(frame.length - 4); expect(JSON.parse(frame.subarray(4).toString())).toEqual({ type: 'history' }); });
  it('rejects non HTTP URLs and invalid selectors before spawning', () => { expect(() => download('download-1', { url: 'file:///tmp/x', format: 'mp4', quality: 'best' }, () => undefined)).toThrow(/HTTP/); expect(() => download('download-1', { url: 'https://example.test', format: 'mp4', quality: 'best', formatId: 'x;rm -rf' }, () => undefined)).toThrow(/format ID/); });
});
