import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MailMessage } from '../../common/services/mail.service.js';

const sent = vi.hoisted(() => [] as MailMessage[]);
vi.mock('../../common/services/mail.service.js', () => ({
  sendMail: async (message: MailMessage) => void sent.push(message),
}));
vi.mock('../settings/settings.service.js', () => ({
  getSettings: async () => ({ store: { name: 'The Lantern Library' } }),
}));

import type { AdminOrderDto } from './order.mapper.js';
import {
  sendOrderCancelledEmail,
  sendOrderDeliveredEmail,
  sendOrderShippedEmail,
  sendPaymentReceivedEmail,
  sendReturnDecisionEmail,
} from './order.emails.js';

const order = (overrides: object = {}) =>
  ({
    _id: 'order1',
    customerId: 'customer1',
    orderNumber: 'TLL-1042',
    items: [
      {
        title: 'Handwritten letter',
        quantity: 1,
        lineTotal: 700,
        coverImageUrl: null,
        personalization: { label: null, message: 'secret words' },
      },
    ],
    subtotal: 700,
    discount: 0,
    deliveryCharge: 80,
    deliverySpeed: 'standard',
    codFee: 0,
    giftWrapFee: 0,
    giftCardAmount: 0,
    total: 780,
    paymentStatus: 'paid',
    customerName: 'Mehak',
    customerEmail: 'mehak@test.com',
    addressLine: 'House 12, Lane 3',
    locality: 'Rajbagh',
    city: 'Srinagar',
    state: 'Jammu and Kashmir',
    pincode: '190008',
    country: 'IN',
    shipment: {
      courier: 'India Post',
      trackingNumber: 'EA123456789IN',
      trackingUrl: 'https://track.test/?id=1&x=2',
    },
    ...overrides,
  }) as unknown as AdminOrderDto;

const returned = (resolutionNote: string | null, status = 'approved') =>
  order({ returnRequest: { status, resolutionNote } });

describe('order update emails', () => {
  beforeEach(() => {
    sent.length = 0;
  });

  it.each([
    ['Payment received', () => sendPaymentReceivedEmail(order()), ['₹780', 'Handwritten letter']],
    [
      'On its way',
      () => sendOrderShippedEmail(order()),
      ['India Post', 'EA123456789IN', 'House 12, Lane 3', 'https://track.test/?id=1&amp;x=2'],
    ],
    [
      'Delivered',
      () => sendOrderDeliveredEmail(order(), { enabled: true, windowDays: 7 }),
      ['within 7 days', 'short review'],
    ],
    ['Order cancelled', () => sendOrderCancelledEmail(order(), 'shop'), ['will be refunded']],
    [
      'Return approved',
      () => sendReturnDecisionEmail(returned('Keep the wrapping.')),
      ['Keep the wrapping.'],
    ],
    [
      'Return not approved',
      () => sendReturnDecisionEmail(returned(null, 'declined')),
      ['approve the return'],
    ],
  ] as [string, () => Promise<void>, string[]][])(
    '"%s" shows its headline and details, never the personal message',
    async (headline, send, details) => {
      await send();
      const { html, text } = sent[0]!;
      for (const part of [headline, 'TLL-1042', 'Mehak', ...details]) {
        expect(html).toContain(part);
      }
      expect(html + text).not.toContain('secret words');
    }
  );

  it('has no button when there is nothing to open', async () => {
    const guest = order({
      customerId: null,
      shipment: { courier: 'India Post', trackingNumber: null, trackingUrl: null },
    });
    await sendOrderShippedEmail(guest);
    await sendPaymentReceivedEmail(guest);
    for (const { html } of sent) expect(html).not.toContain('<a href');
  });

  it("shows the shop's note as text, never as markup", async () => {
    await sendReturnDecisionEmail(returned('<img src=x>'));
    expect(sent[0]!.html).not.toContain('<img src=x>');
    expect(sent[0]!.html).toContain('&lt;img src=x&gt;');
  });
});
