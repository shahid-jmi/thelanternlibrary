import { describe, expect, it } from 'vitest';
import { convertFromInr, currencyName, formatForeign } from '@/app/lib/currency';

describe('formatForeign', () => {
  it('keeps cents under 100 and whole units above', () => {
    expect(formatForeign(3.528, 'USD')).toBe('$3.53');
    expect(formatForeign(151.4, 'EUR')).toBe('€151');
    expect(formatForeign(1234.5, 'GBP')).toBe('£1,235');
  });

  it("tells dollars apart by their country's prefix", () => {
    expect(formatForeign(20, 'CAD')).toBe('CA$20.00');
    expect(formatForeign(20, 'AUD')).toBe('A$20.00');
  });
});

describe('convertFromInr', () => {
  it('multiplies by the per-rupee rate', () => {
    expect(convertFromInr(15000, 0.0101)).toBeCloseTo(151.5);
  });
});

describe('currencyName', () => {
  it('names the currency in the page language', () => {
    expect(currencyName('USD')).toBe('US Dollar');
  });
});
