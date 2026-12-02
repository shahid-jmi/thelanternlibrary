import { describe, expect, it } from 'vitest';
import type { PublicBook, PublicProduct } from '@/app/api/types';
import { isNewArrival, pickNewArrivals } from './newArrivals';

const NOW = Date.parse('2026-12-02T12:00:00Z');
const daysAgo = (days: number) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();

const book = (id: string, days: number, isAvailable = true) =>
  ({ _id: id, createdAt: daysAgo(days), isAvailable }) as PublicBook;
const product = (id: string, category: string, days: number) =>
  ({
    _id: id,
    createdAt: daysAgo(days),
    isAvailable: true,
    category: { _id: category, name: category, slug: category },
  }) as PublicProduct;

describe('isNewArrival', () => {
  it('is true within 30 days and false after', () => {
    expect(isNewArrival(daysAgo(29), NOW)).toBe(true);
    expect(isNewArrival(daysAgo(31), NOW)).toBe(false);
  });
});

describe('pickNewArrivals', () => {
  it('keeps at most 3 per category, newest first, skipping old and unavailable items', () => {
    const books = [
      book('b1', 1),
      book('b2', 2),
      book('b3', 3),
      book('b4', 4),
      book('old', 40),
      book('gone', 0, false),
    ];
    const products = [product('p1', 'totes', 5), product('p2', 'cards', 0.5)];

    const ids = pickNewArrivals(books, products, NOW).map(({ item }) => item._id);
    expect(ids).toEqual(['p2', 'b1', 'b2', 'b3', 'p1']);
  });
});
