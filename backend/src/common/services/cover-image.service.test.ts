import { beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';

const sent = vi.hoisted(() => [] as { Key: string; Body: Buffer; CacheControl?: string }[]);
vi.mock('../../config/r2.js', () => ({
  r2: async () => ({
    client: { send: async (command: { input: (typeof sent)[number] }) => sent.push(command.input) },
    sdk: {
      PutObjectCommand: class {
        constructor(public input: unknown) {}
      },
      DeleteObjectCommand: class {
        constructor(public input: unknown) {}
      },
    },
  }),
}));

const { coverImageKeys, coverThumbKeyFor, uploadCoverImageAsset } =
  await import('./cover-image.service.js');
const { toCoverImageDto } = await import('../models/coverImage.js');
const { needsThumb } = await import('../../scripts/backfillCoverThumbs.js');

const photo = () =>
  sharp({ create: { width: 1600, height: 1000, channels: 3, background: '#a0522d' } })
    .png()
    .toBuffer();

describe('uploadCoverImageAsset', () => {
  beforeEach(() => {
    sent.length = 0;
  });

  it('saves a large and a small copy, side by side', async () => {
    const uploaded = await uploadCoverImageAsset(await photo(), 'gallery');
    expect(uploaded.key).toMatch(/^gallery\/[0-9a-f-]+\.webp$/);
    expect(uploaded.thumbKey).toBe(uploaded.key.replace('.webp', '-thumb.webp'));
    expect(uploaded.thumbUrl.endsWith(uploaded.thumbKey)).toBe(true);
    expect(sent.map((object) => object.Key).sort()).toEqual(
      [uploaded.key, uploaded.thumbKey].sort()
    );

    const widths = await Promise.all(
      sent.map(async (object) => [object.Key, (await sharp(object.Body).metadata()).width])
    );
    expect(Object.fromEntries(widths)).toEqual({
      [uploaded.key]: 1200,
      [uploaded.thumbKey]: 480,
    });
  });

  it('lets browsers keep both for a year, since every upload is a new file name', async () => {
    const first = await uploadCoverImageAsset(await photo());
    const second = await uploadCoverImageAsset(await photo());
    expect(first.key).not.toBe(second.key);
    expect(sent.every((object) => object.CacheControl?.includes('immutable'))).toBe(true);
  });
});

describe('cover photo helpers', () => {
  it('names the small copy beside the large one', () => {
    expect(coverThumbKeyFor('covers/abc.webp')).toBe('covers/abc-thumb.webp');
  });

  it('lists both files of a photo for deleting, and only real ones', () => {
    expect(coverImageKeys({ url: 'u', key: 'a.webp', thumbKey: 'a-thumb.webp' })).toEqual([
      'a.webp',
      'a-thumb.webp',
    ]);
    expect(coverImageKeys({ url: 'u', key: 'a.webp' })).toEqual(['a.webp']);
    expect(coverImageKeys({ url: 'u', key: null })).toEqual([]);
  });

  it('sends the large copy as the small one until a small copy exists', () => {
    expect(toCoverImageDto({ url: 'big', key: 'k' }).thumbUrl).toBe('big');
    expect(toCoverImageDto({ url: 'big', key: 'k', thumbUrl: 'small' }).thumbUrl).toBe('small');
  });
});

describe('backfill: which photos need a small copy', () => {
  it('only our own photos without one', () => {
    expect(needsThumb({ url: 'https://r2/x.webp', key: 'covers/x.webp' })).toBe(true);
    expect(needsThumb({ url: 'https://r2/x.webp', key: 'covers/x.webp', thumbKey: 't' })).toBe(
      false
    );
    // Outside our bucket, or no photo: nothing to download.
    expect(needsThumb({ url: 'https://elsewhere/x.jpg', key: null })).toBe(false);
    expect(needsThumb({ url: 'https://shop.test/placeholder-cover.png', key: 'p' })).toBe(false);
    expect(needsThumb(undefined)).toBe(false);
  });
});
