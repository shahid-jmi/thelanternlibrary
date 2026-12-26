import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// R2 itself is replaced: these tests check when files are deleted.
const r2 = vi.hoisted(() => ({ deleted: [] as string[], failFor: new Set<string>() }));
vi.mock('../config/r2.js', () => ({
  r2: async () => ({
    client: {
      send: async (command: { input: { Key: string } }) => {
        if (r2.failFor.has(command.input.Key)) throw new Error('R2 unavailable');
        r2.deleted.push(command.input.Key);
      },
    },
    sdk: {
      DeleteObjectCommand: class {
        constructor(public input: unknown) {}
      },
    },
  }),
}));

const { IMAGE_DELETE_DELAY_DAYS, deleteDueImages, scheduleImageDeletion } =
  await import('../common/services/cover-image.service.js');
const { deleteItemImagesQuietly } = await import('../common/services/item-images.service.js');
const { default: PendingImageDeletion } = await import('../common/services/imageDeletion.model.js');
const { runJob } = await import('../jobs.js');
const { startTestDatabase, stopTestDatabase } = await import('./db.js');

const DAY = 24 * 60 * 60 * 1000;
const later = (days: number) => new Date(Date.now() + days * DAY);

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  r2.deleted.length = 0;
  r2.failFor.clear();
  await PendingImageDeletion.deleteMany({});
});

describe('replaced and removed photos', () => {
  it('stay in R2 for 30 days, then are deleted once', async () => {
    expect(IMAGE_DELETE_DELAY_DAYS).toBe(30);
    await deleteItemImagesQuietly([
      { key: 'books/a.webp', mediumKey: 'books/a-medium.webp', thumbKey: 'books/a-thumb.webp' },
    ] as never);
    expect(r2.deleted).toEqual([]);
    expect(await PendingImageDeletion.countDocuments()).toBe(3);

    // Day 29: still there.
    expect(await deleteDueImages(later(29))).toBe(0);
    expect(r2.deleted).toEqual([]);

    // Day 31: gone, and overlapping runs delete each file once.
    const counts = await Promise.all([deleteDueImages(later(31)), deleteDueImages(later(31))]);
    expect(counts[0]! + counts[1]!).toBe(3);
    expect(r2.deleted.sort()).toEqual([
      'books/a-medium.webp',
      'books/a-thumb.webp',
      'books/a.webp',
    ]);
    expect(await PendingImageDeletion.countDocuments()).toBe(0);
  });

  it('keeps the first date when a file is scheduled twice', async () => {
    await scheduleImageDeletion(['gallery/x.webp'], new Date());
    await scheduleImageDeletion(['gallery/x.webp'], later(20));
    expect(await deleteDueImages(later(31))).toBe(1);
  });

  it('tries a failed delete again later', async () => {
    await scheduleImageDeletion(['gallery/y.webp']);
    r2.failFor.add('gallery/y.webp');
    expect(await deleteDueImages(later(31))).toBe(0);
    expect(await PendingImageDeletion.countDocuments()).toBe(1);

    r2.failFor.clear();
    // The retry waits an hour.
    expect(await deleteDueImages(later(31))).toBe(0);
    expect(await deleteDueImages(new Date(later(31).getTime() + 2 * 60 * 60 * 1000))).toBe(1);
    expect(r2.deleted).toEqual(['gallery/y.webp']);
  });

  it('runs as a job', async () => {
    expect(await runJob({ job: 'image-cleanup' })).toBe(0);
  });
});
