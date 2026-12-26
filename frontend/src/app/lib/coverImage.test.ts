import { describe, expect, it } from 'vitest';
import { coverSrcSet, thumbOf } from '@/app/lib/coverImage';

describe('cover photo sizes', () => {
  it('uses the small copy where there is one', () => {
    const image = { url: 'big.webp', key: 'k', thumbUrl: 'small.webp' };
    expect(thumbOf(image)).toBe('small.webp');
    expect(coverSrcSet(image)).toBe('small.webp 480w, big.webp 1200w');
  });

  it('falls back to the large copy for photos saved before small ones existed', () => {
    const image = { url: 'big.webp', key: 'k' };
    expect(thumbOf(image)).toBe('big.webp');
    expect(coverSrcSet(image)).toBeUndefined();
    expect(coverSrcSet({ ...image, thumbUrl: 'big.webp' })).toBeUndefined();
  });
});
