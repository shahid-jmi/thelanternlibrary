import type { ItemType } from '@/app/api/types';

// The books and products this browser looked at most recently, newest first.
// Kept only on this device (nothing is sent until a page asks for the
// current details); ids rather than slugs, since slugs can change.
const STORAGE_KEY = 'recently-viewed';
export const RECENTLY_VIEWED_LIMIT = 12;

export interface ViewedRef {
  itemType: ItemType;
  id: string;
}

const isRef = (value: unknown): value is ViewedRef =>
  typeof value === 'object' &&
  value !== null &&
  ((value as ViewedRef).itemType === 'book' || (value as ViewedRef).itemType === 'product') &&
  /^[a-f\d]{24}$/i.test((value as ViewedRef).id);

export function readRecentlyViewed(): ViewedRef[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isRef).slice(0, RECENTLY_VIEWED_LIMIT) : [];
  } catch {
    // Private mode or blocked storage: no history, nothing breaks.
    return [];
  }
}

/** Moves an item to the front of the list. */
export function recordView(ref: ViewedRef): void {
  const next = [
    ref,
    ...readRecentlyViewed().filter(
      (item) => !(item.itemType === ref.itemType && item.id === ref.id)
    ),
  ].slice(0, RECENTLY_VIEWED_LIMIT);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: skip.
  }
}
