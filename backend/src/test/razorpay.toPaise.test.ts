import { describe, expect, it } from 'vitest';
import { toPaise } from '../modules/payments/razorpay.client.js';

describe('toPaise', () => {
  it('converts rupees to whole paise', () => {
    expect(toPaise(151)).toBe(15100);
  });

  it('rounds away floating-point error', () => {
    expect(19.99 * 100).not.toBe(1999);
    expect(toPaise(19.99)).toBe(1999);
  });
});
