import { describe, expect, it } from 'vitest';
import { escapeHtml, rupees } from './emailLayout.js';

// The shared helpers replaced identical private copies in the alerts, gift
// card, review and coupon code. These pin them to that exact behaviour.
const previousEscape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const previousRupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

describe('escapeHtml', () => {
  it('escapes &, <, > and " (attribute-safe in double quotes)', () => {
    expect(escapeHtml('<a href="x">Tom & Jerry</a>')).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&lt;/a&gt;'
    );
    expect(escapeHtml('&amp;')).toBe('&amp;amp;');
  });

  it('leaves ordinary text alone, Urdu and prices included', () => {
    for (const text of [
      'The Alchemist',
      'کیمیا گر',
      'Order LL-1001 for ₹1,50,000',
      "Mehak's gift",
    ]) {
      expect(escapeHtml(text)).toBe(text);
    }
  });

  it('gives exactly what the old copies gave', () => {
    for (const text of ['', 'a<b>c', '"quoted" & <tagged>', 'GIFT-ABCD-WXYZ', '₹450 <script>']) {
      expect(escapeHtml(text)).toBe(previousEscape(text));
    }
  });
});

describe('rupees', () => {
  it('writes amounts the Indian way', () => {
    expect(rupees(450)).toBe('₹450');
    expect(rupees(150000)).toBe('₹1,50,000');
    expect(rupees(1234.5)).toBe('₹1,234.5');
  });

  it('gives exactly what the old copies gave', () => {
    for (const amount of [0, 1, 999, 1000, 100000, 1000000, 12.25]) {
      expect(rupees(amount)).toBe(previousRupees(amount));
    }
  });
});
