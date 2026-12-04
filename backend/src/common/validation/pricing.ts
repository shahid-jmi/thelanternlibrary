import type { z } from 'zod';
import { nullableWholeNumber } from './stockFields.js';

// The "was" price shown crossed out beside the real one. Blank = not on sale.
// `price` is always what the customer pays; this is display only.
export const compareAtPriceField = nullableWholeNumber('Original price').optional();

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
