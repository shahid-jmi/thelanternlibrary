import { beforeEach, describe, expect, it } from 'vitest';
import { checkoutKeyFor, clearCheckoutKey, isKeyReused } from '@/app/lib/checkoutKey';

const details = { items: [{ itemId: 'b1', quantity: 1 }], customerName: 'Mehak' };

beforeEach(() => {
  sessionStorage.clear();
});

describe('checkout keys', () => {
  it('keeps one key for the same details, even after a reload of the page', () => {
    const first = checkoutKeyFor('order', details);
    expect(first).toMatch(/^[0-9a-f-]{32,36}$/);
    // Same details, keys in another order: still the same attempt.
    expect(checkoutKeyFor('order', { customerName: 'Mehak', items: details.items })).toBe(first);
    // sessionStorage survives a reload; the module keeps nothing in memory.
    expect(JSON.parse(sessionStorage.getItem('lantern-checkout-key:order')!).key).toBe(first);
  });

  it('starts a new key when the cart or details change, or after success', () => {
    const first = checkoutKeyFor('order', details);
    const changed = checkoutKeyFor('order', { ...details, customerName: 'Zoya' });
    expect(changed).not.toBe(first);
    clearCheckoutKey('order');
    expect(checkoutKeyFor('order', { ...details, customerName: 'Zoya' })).not.toBe(changed);
  });

  it('keeps orders and gift card purchases apart', () => {
    expect(checkoutKeyFor('gift-card', details)).not.toBe(checkoutKeyFor('order', details));
  });

  it("recognises the server's refusal of a reused key", () => {
    expect(isKeyReused({ response: { data: { code: 'IDEMPOTENCY_KEY_REUSED' } } })).toBe(true);
    expect(isKeyReused(new Error('x'))).toBe(false);
  });
});
