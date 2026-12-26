import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import type { ItemImage } from '../models/itemImage.js';
import { coverOf, imagesOf, planImages } from './item-images.service.js';
import { PLACEHOLDER_COVER_URL } from './cover-image.service.js';

const image = (name: string): ItemImage => ({
  _id: new Types.ObjectId(),
  url: `https://cdn.test/${name}.webp`,
  key: `books/${name}.webp`,
  thumbUrl: `https://cdn.test/${name}-thumb.webp`,
  thumbKey: `books/${name}-thumb.webp`,
});

describe('planImages', () => {
  const a = image('a');
  const b = image('b');
  const c = image('c');

  it('keeps current images and appends new files when no order is sent', () => {
    const plan = planImages([a, b], 2, undefined);
    expect(plan.slots).toEqual([
      { kind: 'existing', image: a },
      { kind: 'existing', image: b },
      { kind: 'new', fileIndex: 0 },
      { kind: 'new', fileIndex: 1 },
    ]);
    expect(plan.removed).toEqual([]);
  });

  it('reorders, mixes in new files, and reports dropped images', () => {
    const plan = planImages([a, b, c], 1, [`existing:${c._id}`, 'new:0', `existing:${a._id}`]);
    expect(plan.slots).toEqual([
      { kind: 'existing', image: c },
      { kind: 'new', fileIndex: 0 },
      { kind: 'existing', image: a },
    ]);
    expect(plan.removed).toEqual([b]);
  });

  it('rejects unknown, repeated or out-of-range references', () => {
    expect(() => planImages([a], 0, [`existing:${new Types.ObjectId()}`])).toThrow();
    expect(() => planImages([a], 0, [`existing:${a._id}`, `existing:${a._id}`])).toThrow();
    expect(() => planImages([], 1, ['new:1'])).toThrow();
  });

  it('allows at most 5 images', () => {
    expect(() => planImages([a, b, c], 3, undefined)).toThrow('Validation failed');
  });
});

describe('imagesOf / coverOf', () => {
  it('reads a not-yet-migrated single coverImage as a one-image list', () => {
    const legacy = { coverImage: { url: 'https://cdn.test/old.webp', key: 'covers/old.webp' } };
    expect(imagesOf(legacy)).toMatchObject([
      { url: 'https://cdn.test/old.webp', thumbUrl: 'https://cdn.test/old.webp' },
    ]);
    expect(coverOf(legacy).url).toBe('https://cdn.test/old.webp');
  });

  it('falls back to the placeholder with no images', () => {
    expect(imagesOf({ coverImage: { url: PLACEHOLDER_COVER_URL, key: null } })).toEqual([]);
    // Placeholders saved before the lantern image, or under another site address.
    for (const url of [
      'https://placehold.co/400x600/e2e8f0/64748b?text=No+Cover+Available',
      'https://dev.example.com/placeholder-cover.png',
    ]) {
      expect(imagesOf({ coverImage: { url, key: null } })).toEqual([]);
    }
    expect(PLACEHOLDER_COVER_URL).toMatch(/\/placeholder-cover\.png$/);
    expect(coverOf({ images: [] })).toEqual({
      url: PLACEHOLDER_COVER_URL,
      mediumUrl: PLACEHOLDER_COVER_URL,
      thumbUrl: PLACEHOLDER_COVER_URL,
      key: null,
    });
  });

  it('uses the first image as the cover', () => {
    const first = image('first');
    expect(coverOf({ images: [first, image('second')] })).toEqual({
      url: first.url,
      // No medium copy saved yet: the large one stands in.
      mediumUrl: first.url,
      thumbUrl: first.thumbUrl,
      key: first.key,
    });
  });
});
