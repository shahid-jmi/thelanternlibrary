import type { z } from 'zod';
import { nullableWholeNumber } from './stockFields.js';

// Well above anything the shop sells; it catches a slipped finger
// (₹4,00,00,000 for ₹400) before customers are charged it.
export const MAX_PRICE = 1_000_000;
export const MAX_DELIVERY_CHARGE = 100_000;

// The "was" price shown crossed out beside the real one. Blank = not on sale.
// `price` is always what the customer pays; this is display only.
export const compareAtPriceField = nullableWholeNumber('Original price')
  .refine((value) => value === null || value <= MAX_PRICE, {
    message: `Original price must be at most ₹${MAX_PRICE.toLocaleString('en-IN')}`,
  })
  .optional();

// A crossed-out price that isn't higher than the real one would read as a
// fake discount, so the form must either raise it or clear it.
export const checkCompareAtPrice = (
  value: { price: number; compareAtPrice?: number | null },
  ctx: z.RefinementCtx
): void => {
  if (value.compareAtPrice != null && value.compareAtPrice <= value.price) {
    ctx.addIssue({
      code: 'custom',
      path: ['compareAtPrice'],
      message: 'Original price must be higher than the price, or left blank',
    });
  }
};
