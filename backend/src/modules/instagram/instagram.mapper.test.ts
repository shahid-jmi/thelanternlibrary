import { describe, expect, it } from 'vitest';
import { toPublicInstagramPosts } from './instagram.mapper.js';

const post = (overrides: Record<string, string>) => ({
  id: '1',
  media_type: 'IMAGE' as const,
  media_url: 'https://scontent.cdninstagram.com/a.jpg',
  permalink: 'https://www.instagram.com/p/abc/',
  timestamp: '2026-01-01T00:00:00+0000',
  ...overrides,
});

describe('toPublicInstagramPosts', () => {
  it('passes on ordinary Instagram links', () => {
    expect(toPublicInstagramPosts([post({})])).toHaveLength(1);
  });

  it('drops posts whose link or picture is not an http(s) address', () => {
    expect(toPublicInstagramPosts([post({ permalink: 'javascript:alert(1)' })])).toEqual([]);
    expect(toPublicInstagramPosts([post({ media_url: 'data:image/png;base64,AAAA' })])).toEqual([]);
  });
});
