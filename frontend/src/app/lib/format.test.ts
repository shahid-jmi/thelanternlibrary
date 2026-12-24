import { describe, expect, it } from 'vitest';
import { endOfDayIso, formatPrice, startOfDayIso, toDateInput } from '@/app/lib/format';

describe('formatPrice', () => {
  it('formats with the ₹ symbol and rounds to whole rupees', () => {
    expect(formatPrice(15.99)).toBe('₹16');
    expect(formatPrice(15.4)).toBe('₹15');
  });

  it('handles whole numbers', () => {
    expect(formatPrice(12)).toBe('₹12');
  });
});

describe('whole-day dates (coupon Starts / Ends)', () => {
  it('starts at the first moment and ends at the last moment of the local day', () => {
    const start = new Date(startOfDayIso('2026-12-31'));
    const end = new Date(endOfDayIso('2026-12-31'));
    expect([start.getFullYear(), start.getMonth(), start.getDate()]).toEqual([2026, 11, 31]);
    expect([start.getHours(), start.getMinutes()]).toEqual([0, 0]);
    expect([end.getFullYear(), end.getMonth(), end.getDate()]).toEqual([2026, 11, 31]);
    expect([end.getHours(), end.getMinutes(), end.getSeconds()]).toEqual([23, 59, 59]);
  });

  it('reads a saved end back as the same day', () => {
    expect(toDateInput(endOfDayIso('2026-12-31'))).toBe('2026-12-31');
    expect(toDateInput(startOfDayIso('2027-01-01'))).toBe('2027-01-01');
  });
});
