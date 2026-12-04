import { describe, expect, it } from 'vitest';
import { isOnSale, percentOff } from '@/app/lib/pricing';

describe('pricing', () => {
  it('only counts a higher original price as a sale', () => {
    expect(isOnSale({ price: 300, compareAtPrice: 400 })).toBe(true);
    expect(isOnSale({ price: 300, compareAtPrice: 300 })).toBe(false);
    expect(isOnSale({ price: 300, compareAtPrice: null })).toBe(false);
  });

  it('rounds the saving to a whole percent', () => {
    expect(percentOff(300, 400)).toBe(25);
    expect(percentOff(199, 299)).toBe(33);
  });
});
