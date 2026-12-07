/** Whether an item has a real crossed-out price (higher than what it costs). */
export function isOnSale(item: { price: number; compareAtPrice: number | null }): boolean {
  return item.compareAtPrice !== null && item.compareAtPrice > item.price;
}

/** Whole-percent saving, e.g. 400 → 300 is 25. */
export function percentOff(price: number, compareAtPrice: number): number {
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}
