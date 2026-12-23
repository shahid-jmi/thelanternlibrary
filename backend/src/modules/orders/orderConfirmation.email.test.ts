import { describe, expect, it } from 'vitest';
import type { AdminOrderDto } from './order.mapper.js';
import { orderConfirmationHtml } from './orderConfirmation.email.js';

const item = {
  title: 'The Alchemist',
  quantity: 2,
  lineTotal: 1000,
  coverImageUrl: 'https://cdn.test/a-thumb.webp',
  personalization: null,
};
const order = (overrides: object = {}) =>
  ({
    orderNumber: 'TLL-1001',
    items: [item],
    subtotal: 1000,
    discount: 100,
    couponCode: 'EID10',
    deliveryCharge: 0,
    deliverySpeed: 'standard',
    codFee: 40,
    giftWrapFee: 0,
    giftCardAmount: 0,
    giftCardCode: null,
    total: 940,
    customerName: 'Mehak',
    addressLine: 'House 12, Lane 3',
    locality: 'Rajbagh',
    city: 'Srinagar',
    state: 'Jammu and Kashmir',
    pincode: '190008',
    country: 'IN',
    ...overrides,
  }) as unknown as AdminOrderDto;
const context = {
  storeName: 'The Lantern Library',
  intro: 'Thank you for your order.',
  delivery: 'Expected delivery: 2 to 4 days after dispatch.',
  link: 'https://shop.test/order/1?token=a&b=1',
};

describe('orderConfirmationHtml', () => {
  it('shows what was ordered, what it cost, where it goes and the order link', () => {
    const html = orderConfirmationHtml(order(), context);
    for (const part of [
      'TLL-1001',
      'The Alchemist',
      'Quantity 2',
      'Discount (EID10)',
      '−₹100',
      'Free',
      'Cash on delivery fee',
      '₹940',
      'House 12, Lane 3',
      'Srinagar, Jammu and Kashmir, 190008',
      context.delivery,
      'href="https://shop.test/order/1?token=a&amp;b=1"',
    ]) {
      expect(html).toContain(part);
    }
  });

  it('leaves out the button without a link, and photos that only work on the site', () => {
    const html = orderConfirmationHtml(
      order({ items: [{ ...item, coverImageUrl: '/placeholder-cover.png' }] }),
      { ...context, link: null }
    );
    expect(html).not.toContain('View your order');
    expect(html).not.toContain('placeholder-cover');
  });

  it("shows the customer's text as text, and never their personal message", () => {
    const bad = '<img src=x>';
    const html = orderConfirmationHtml(
      order({
        customerName: bad,
        addressLine: bad,
        items: [{ ...item, personalization: { label: null, message: 'secret words' } }],
      }),
      context
    );
    expect(html).not.toContain(bad);
    expect(html).toContain('Personalized');
    expect(html).not.toContain('secret words');
  });
});
