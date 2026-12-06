import { describe, expect, it } from 'vitest';
import { crossedLowStock } from './lowStock.alert.js';

describe('crossedLowStock', () => {
  it('fires once when stock drops to the low level, and again when it sells out', () => {
    expect(crossedLowStock(5, 2, 2)).toBe(true); // became low
    expect(crossedLowStock(2, 1, 2)).toBe(false); // already low
    expect(crossedLowStock(1, 0, 2)).toBe(true); // sold out
    expect(crossedLowStock(10, 8, 2)).toBe(false); // still plenty
    expect(crossedLowStock(1, 3, 2)).toBe(false); // restocked
  });
});
