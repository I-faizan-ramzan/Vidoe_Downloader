import { describe, expect, it } from 'vitest';
import { isDirectMediaUrl } from './native';
describe('media detection', () => { it('recognizes direct media and manifests', () => { expect(isDirectMediaUrl('https://example.test/a.mp4')).toBe(true); expect(isDirectMediaUrl('https://example.test/a.m3u8?token=x')).toBe(true); expect(isDirectMediaUrl('https://example.test/watch/123')).toBe(false); }); });
