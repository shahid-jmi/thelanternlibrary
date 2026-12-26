import { createHmac } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

// Outgoing email, captured (the gift card itself travels by email).
const sentMail = vi.hoisted(
  () => [] as Array<{ to: string; subject: string; text: string; html?: string }>
);
vi.mock('../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async (message: { to: string; subject: string; text: string; html?: string }) => {
    sentMail.push(message);
  }),
  sendPasswordResetEmail: vi.fn(async () => undefined),
}));

import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import env from '../config/env.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import GiftCard from '../modules/gift-cards/giftCard.model.js';
import GiftCardPurchase from '../modules/gift-cards/giftCardPurchase.model.js';
import Counter from '../common/models/counter.js';
import StoreSettings from '../modules/settings/settings.model.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Razorpay's API is stubbed, as in payments.razorpay.api.test.ts.

const app = await listenForTests(createApp());
const KEYS = { keyId: 'rzp_test_key', keySecret: 'test_secret', webhookSecret: 'hook_secret' };
const SUPER = { email: 'super@test.com', password: 'super-secret-1' };
let superToken = '';

const realFetch = globalThis.fetch;
const razorpayCalls: Array<{ url: string; body: { amount?: number; notes?: object } }> = [];

const stubRazorpay = () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (!url.startsWith('https://api.razorpay.com/')) return realFetch(input, init);
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      razorpayCalls.push({ url, body });
      if (url.endsWith('/orders') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({ id: 'order_GIFT1', amount: body.amount, currency: 'INR' }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    })
  );
};

const sign = (orderId: string, paymentId: string) =>
  createHmac('sha256', KEYS.keySecret).update(`${orderId}|${paymentId}`).digest('hex');

const purchase = {
  amount: 1000,
  buyerName: 'Mehak',
  buyerEmail: 'mehak@test.com',
  recipientName: 'Zoya',
  recipientEmail: 'zoya@test.com',
  deliverTo: 'recipient',
  message: 'Happy birthday!',
};
const buy = (overrides: Record<string, unknown> = {}) =>
  request(app)
    .post('/api/v1/gift-cards/purchases')
    .send({ ...purchase, ...overrides });

const turnOnSales = async () => {
  const current = (
    await request(app).get('/api/v1/admin/settings').set('Authorization', `Bearer ${superToken}`)
  ).body;
  const saved = await request(app)
    .put('/api/v1/admin/settings')
    .set('Authorization', `Bearer ${superToken}`)
    .send({ ...current, giftCards: { sellOnline: true, minAmount: 500, maxAmount: 5000 } });
  expect(saved.status).toBe(200);
};

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create({
    email: SUPER.email,
    passwordHash: await hashPassword(SUPER.password),
    role: 'super_admin',
    isActive: true,
  });
  superToken = (await request(app).post('/api/v1/admin/auth/login').send(SUPER)).body
    .token as string;
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  env.razorpay = { ...KEYS };
  razorpayCalls.length = 0;
  stubRazorpay();
  await Promise.all([
    GiftCard.deleteMany({}),
    GiftCardPurchase.deleteMany({}),
    Counter.deleteMany({}),
    StoreSettings.deleteMany({}),
  ]);
});

afterEach(() => {
  env.razorpay = null;
  vi.unstubAllGlobals();
});

describe('buying a gift card on the site', () => {
  it('is off until the admin switches it on, and needs online payment', async () => {
    expect((await request(app).get('/api/v1/settings')).body.giftCards.sellOnline).toBe(false);
    expect((await buy()).status).toBe(404);

    await turnOnSales();
    expect((await request(app).get('/api/v1/settings')).body.giftCards).toEqual({
      sellOnline: true,
      minAmount: 500,
      maxAmount: 5000,
    });

    env.razorpay = null;
    expect((await request(app).get('/api/v1/settings')).body.giftCards.sellOnline).toBe(false);
    expect((await buy()).status).toBe(503);
  });

  it('checks the amount and who it goes to', async () => {
    await turnOnSales();
    const tooSmall = await buy({ amount: 100 });
    expect(tooSmall.status).toBe(400);
    expect(tooSmall.body.details[0].path).toBe('amount');
    expect((await buy({ amount: 6000 })).status).toBe(400);
    const noEmail = await buy({ recipientEmail: '' });
    expect(noEmail.status).toBe(400);
    expect(noEmail.body.details[0].path).toBe('recipientEmail');
    // Sent to the buyer instead: no recipient email needed.
    expect((await buy({ recipientEmail: '', deliverTo: 'buyer' })).status).toBe(201);
  });

  it('issues the card once a signed payment comes back, only once', async () => {
    await turnOnSales();
    const started = await buy();
    expect(started.status).toBe(201);
    expect(started.body).toMatchObject({
      reference: 'GC-1001',
      amount: 1000,
      payment: { keyId: KEYS.keyId, razorpayOrderId: 'order_GIFT1', amount: 100000 },
    });
    expect(razorpayCalls[0]!.body).toMatchObject({
      amount: 100000,
      notes: { type: 'gift_card' },
    });
    expect(await GiftCard.countDocuments()).toBe(0);

    const confirm = (signature: string) =>
      request(app).post(`/api/v1/gift-cards/purchases/${started.body._id}/confirm`).send({
        razorpay_order_id: 'order_GIFT1',
        razorpay_payment_id: 'pay_GIFT',
        razorpay_signature: signature,
      });

    expect((await confirm('forged')).status).toBe(400);
    expect(await GiftCard.countDocuments()).toBe(0);

    const done = await confirm(sign('order_GIFT1', 'pay_GIFT'));
    expect(done.status).toBe(200);
    expect(done.body).toMatchObject({
      reference: 'GC-1001',
      amount: 1000,
      recipientName: 'Zoya',
      emailedTo: 'zoya@test.com',
    });
    expect(done.body.code).toMatch(/^GIFT-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    // Receipts and normal admins see the code shortened; the person the card
    // is for still gets the whole code by email.
    const code = done.body.code as string;
    await vi.waitFor(() => {
      const mail = sentMail.find((message) => message.to === 'zoya@test.com');
      if (!mail) throw new Error('gift card email not sent yet');
      expect(mail.text).toContain(code);
      expect(mail.html).toContain(code);
      expect(mail.text).not.toContain('GIFT-****');
    });

    const card = await GiftCard.findOne({ code: done.body.code }).lean();
    expect(card).toMatchObject({
      initialValue: 1000,
      balance: 1000,
      recipientEmail: 'zoya@test.com',
      senderName: 'Mehak',
      message: 'Happy birthday!',
      issuedByEmail: null,
      sale: {
        reference: 'GC-1001',
        buyerName: 'Mehak',
        buyerEmail: 'mehak@test.com',
        paymentId: 'pay_GIFT',
      },
    });

    // The webhook arriving afterwards doesn't issue a second card.
    const event = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_GIFT', order_id: 'order_GIFT1' } } },
    });
    const hook = await request(app)
      .post('/api/v1/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set(
        'X-Razorpay-Signature',
        createHmac('sha256', KEYS.webhookSecret).update(event).digest('hex')
      )
      .send(event);
    expect(hook.status).toBe(200);
    expect(await GiftCard.countDocuments()).toBe(1);

    // The admin list shows it was bought online.
    const list = await request(app)
      .get('/api/v1/admin/gift-cards')
      .set('Authorization', `Bearer ${superToken}`);
    expect(list.body.items[0].sale).toMatchObject({ reference: 'GC-1001', buyerName: 'Mehak' });
  });

  it('issues the card from the webhook when the browser never comes back', async () => {
    await turnOnSales();
    const started = await buy({ deliverTo: 'buyer', recipientEmail: '' });
    const event = JSON.stringify({
      event: 'order.paid',
      payload: { payment: { entity: { id: 'pay_LATE', order_id: 'order_GIFT1' } } },
    });
    await request(app)
      .post('/api/v1/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set(
        'X-Razorpay-Signature',
        createHmac('sha256', KEYS.webhookSecret).update(event).digest('hex')
      )
      .send(event)
      .expect(200);

    const stored = await GiftCardPurchase.findById(started.body._id).lean();
    expect(stored).toMatchObject({ status: 'paid', paymentId: 'pay_LATE' });
    const card = await GiftCard.findById(stored!.giftCard).lean();
    // Sent to the buyer, to print or pass on.
    expect(card).toMatchObject({ initialValue: 1000, recipientEmail: 'mehak@test.com' });
  });
});
