import type { PublicBook, PublicProduct } from '@/app/api/types';

/** An item counts as a new arrival for this many days after it was added. */
export const NEW_ARRIVAL_DAYS = 30;

/** Most new arrivals shown per category (books count as one category). */
export const NEW_ARRIVALS_PER_CATEGORY = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

export function isNewArrival(createdAt: string, now = Date.now()): boolean {
  const added = new Date(createdAt).getTime();
  if (Number.isNaN(added)) return false;
  return now - added <= NEW_ARRIVAL_DAYS * DAY_MS;
}

export type ShelfItem =
  { kind: 'book'; item: PublicBook } | { kind: 'product'; item: PublicProduct };

const categoryOf = (entry: ShelfItem) =>
  entry.kind === 'book' ? 'books' : `product:${entry.item.category._id}`;

/**
 * The homepage "New Arrivals" shelf: available items added within
 * NEW_ARRIVAL_DAYS, newest first, at most NEW_ARRIVALS_PER_CATEGORY from each
 * category so one busy category can't crowd out the rest.
 */
export function pickNewArrivals(
  books: PublicBook[],
  products: PublicProduct[],
  now = Date.now()
): ShelfItem[] {
  const candidates: ShelfItem[] = [
    ...books.map((item) => ({ kind: 'book' as const, item })),
    ...products.map((item) => ({ kind: 'product' as const, item })),
  ]
    .filter(({ item }) => item.isAvailable && isNewArrival(item.createdAt, now))
    .sort((a, b) => Date.parse(b.item.createdAt) - Date.parse(a.item.createdAt));

  const perCategory = new Map<string, number>();
  return candidates.filter((entry) => {
    const key = categoryOf(entry);
    const count = perCategory.get(key) ?? 0;
    if (count >= NEW_ARRIVALS_PER_CATEGORY) return false;
    perCategory.set(key, count + 1);
    return true;
  });
}
