import { beforeEach, describe, expect, it } from 'vitest';
import { RECENTLY_VIEWED_LIMIT, readRecentlyViewed, recordView } from '@/app/lib/recentlyViewed';

const id = (n: number) => n.toString(16).padStart(24, '0');

describe('recently viewed', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the newest first, without repeats, up to the limit', () => {
    recordView({ itemType: 'book', id: id(1) });
    recordView({ itemType: 'product', id: id(2) });
    recordView({ itemType: 'book', id: id(1) });
    expect(readRecentlyViewed()).toEqual([
      { itemType: 'book', id: id(1) },
      { itemType: 'product', id: id(2) },
    ]);

    for (let n = 10; n < 30; n += 1) recordView({ itemType: 'book', id: id(n) });
    expect(readRecentlyViewed()).toHaveLength(RECENTLY_VIEWED_LIMIT);
  });

  it('ignores anything odd in storage', () => {
    localStorage.setItem('recently-viewed', '{not json');
    expect(readRecentlyViewed()).toEqual([]);
    localStorage.setItem('recently-viewed', JSON.stringify([{ itemType: 'hack', id: 'x' }]));
    expect(readRecentlyViewed()).toEqual([]);
  });
});
