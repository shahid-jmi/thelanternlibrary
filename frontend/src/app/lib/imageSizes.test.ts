import { describe, expect, it } from 'vitest';
import { itemSrcSet } from '@/app/lib/imageSizes';

describe('itemSrcSet', () => {
  it('offers all three sizes of a book or product photo', () => {
    expect(itemSrcSet({ url: 'l.webp', mediumUrl: 'm.webp', thumbUrl: 's.webp' })).toBe(
      's.webp 480w, m.webp 800w, l.webp 1200w'
    );
  });

  it('leaves out the medium size until the photo has one', () => {
    expect(itemSrcSet({ url: 'l.webp', thumbUrl: 's.webp' })).toBe('s.webp 480w, l.webp 1200w');
    // The API sends the large copy as the medium one until then.
    expect(itemSrcSet({ url: 'l.webp', mediumUrl: 'l.webp', thumbUrl: 's.webp' })).toBe(
      's.webp 480w, l.webp 1200w'
    );
  });
});
