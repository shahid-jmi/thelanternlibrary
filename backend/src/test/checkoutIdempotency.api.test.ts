import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

// Outgoing email, captured.
const sentMail = vi.hoisted(() => [] as Array<{ to: string; subject: string; text: string }>);
vi.mock('../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async (message: { to: string; subject: string; text: string }) => {
    sentMail.push(message);
  }),
  sendPasswordResetEmail: vi.fn(async () => undefined),
  logUnsentSecret: vi.fn(),
}));

import createApp from '../app.js';
import env from '../config/env.js';
import { listenForTests } from './server.js';
import Book from '../modules/books/book.model.js';
import Order from '../modules/orders/order.model.js';
import Counter from '../common/models/counter.js';
import Coupon from '../modules/coupons/coupon.model.js';
import GiftCard from '../modules/gift-cards/giftCard.model.js';
import GiftCardPurchase from '../modules/gift-cards/giftCardPurchase.model.js';
import StockMovement from '../modules/inventory/stockMovement.model.js';
import StoreSettings, { DEFAULT_SETTINGS } from '../modules/settings/settings.model.js';
import CheckoutAttempt from '../common/idempotency/checkoutAttempt.model.js';
import { drainBackgroundTasks } from '../common/utils/backgroundTasks.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// A checkout repeated with the same Idempotency-Key (a retry after a lost
// connection, a double tap, a refresh) makes one order and takes everything
// once. Razorpay is stubbed (test keys only).

const app = await listenForTests(createApp());
const KEYS = { keyId: 'rzp_test_key', keySecret: 'test_secret', webhookSecret: 'hook_secret' };
let bookId = '';
const realFetch = globalThis.fetch;
let razorpayOrders = 0;

const address = {
  customerName: 'Mehak',
  customerPhone: '+91-9876543210',
  customerEmail: 'mehak@test.com',
  addressLine: 'House 12, Lane 3',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
};
const KEY = 'checkout-key-0001-abcdef';
const order = (body: Record<string, unknown>, key: string | null = KEY) => {
  const req = request(app).post('/api/v1/orders');
  if (key) req.set('Idempotency-Key', key);
  return req.send({
    items: [{ itemType: 'book', itemId: bookId, quantity: 1 }],
    ...address,
    paymentPlan: 'cod',
    ...body,
  });
};
const stock = async () => (await Book.findById(bookId).lean())!.stock;
const confirmations = () => sentMail.filter((mail) => mail.to === 'mehak@test.com');

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  sentMail.length = 0;
  razorpayOrders = 0;
  await Promise.all([
    Book.deleteMany({}),
    Order.deleteMany({}),
    Counter.deleteMany({}),
    Coupon.deleteMany({}),
    GiftCard.deleteMany({}),
    GiftCardPurchase.deleteMany({}),
    StockMovement.deleteMany({}),
    CheckoutAttempt.deleteMany({}),
  ]);
  await StoreSettings.findOneAndUpdate(
    { key: 'store' },
    {
      ...DEFAULT_SETTINGS,
      cod: { enabled: true, fee: 40, maxOrderTotal: null, localOnly: false },
      giftCards: { sellOnline: true, minAmount: 500, maxAmount: 5000 },
    },
    { upsert: true }
  );
  bookId = (
    await Book.create({
      title: { en: 'The Alchemist' },
      description: { en: 'x' },
      author: 'Coelho',
      price: 500,
      genre: 'fiction',
      language: 'english',
      stock: 5,
    })
  )._id.toString();
});

afterEach(async () => {
  await drainBackgroundTasks();
  env.razorpay = null;
  vi.unstubAllGlobals();
});

const stubRazorpay = () => {
  env.razorpay = { ...KEYS };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (!url.startsWith('https://api.razorpay.com/')) return realFetch(input, init);
      if (url.endsWith('/orders') && init?.method === 'POST') {
        razorpayOrders += 1;
        const body = JSON.parse(String(init.body)) as { amount: number };
        return new Response(
          JSON.stringify({ id: `order_R${razorpayOrders}`, amount: body.amount, currency: 'INR' }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    })
  );
};

describe('placing an order with an Idempotency-Key', () => {
  it('returns the same order and working link when repeated, taking everything once', async () => {
    await Coupon.create({ code: 'TEN', discountType: 'percent', value: 10 });
    await GiftCard.create({
      code: 'GIFT-AAAA-BBBB',
      initialValue: 200,
      balance: 200,
      expiresAt: new Date(Date.now() + 365 * 864e5),
    });
    const body = { couponCode: 'TEN', giftCardCode: 'GIFT-AAAA-BBBB' };

    const first = await order(body);
    const second = await order(body);
    await drainBackgroundTasks();

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body._id).toBe(first.body._id);
    expect(second.body.accessToken).toBe(first.body.accessToken);
    expect(await Order.countDocuments()).toBe(1);

    // The link from either response opens the order.
    const link = await request(app)
      .get(`/api/v1/orders/${first.body._id as string}`)
      .query({ token: second.body.accessToken as string });
    expect(link.status).toBe(200);

    expect(await stock()).toBe(4);
    expect(await StockMovement.countDocuments()).toBe(1);
    expect((await Coupon.findOne({ code: 'TEN' }).lean())!.usedCount).toBe(1);
    expect((await GiftCard.findOne({ code: 'GIFT-AAAA-BBBB' }).lean())!.balance).toBe(0);
    expect(confirmations()).toHaveLength(1);
  });

  it('makes one order when the same request arrives several times at once', async () => {
    const responses = await Promise.all([order({}), order({}), order({}), order({})]);
    await drainBackgroundTasks();

    expect(responses.map((r) => r.status)).toEqual([201, 201, 201, 201]);
    expect(new Set(responses.map((r) => r.body._id as string)).size).toBe(1);
    expect(new Set(responses.map((r) => r.body.accessToken as string)).size).toBe(1);
    expect(await Order.countDocuments()).toBe(1);
    expect(await stock()).toBe(4);
    expect(confirmations()).toHaveLength(1);
  });

  it('refuses the same key with different order details', async () => {
    expect((await order({})).status).toBe(201);
    const changed = await order({ items: [{ itemType: 'book', itemId: bookId, quantity: 2 }] });
    expect(changed.status).toBe(409);
    expect(changed.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(await Order.countDocuments()).toBe(1);
    expect(await stock()).toBe(4);
  });

  it('lets a failed order (out of stock) be retried with the same key', async () => {
    await Book.updateOne({ _id: bookId }, { $set: { stock: 0 } });
    const failed = await order({});
    expect(failed.status).toBe(409);
    expect(await CheckoutAttempt.countDocuments()).toBe(0);

    await Book.updateOne({ _id: bookId }, { $set: { stock: 2 } });
    const retried = await order({});
    expect(retried.status).toBe(201);
    expect(await Order.countDocuments()).toBe(1);
  });

  it('checks the key, and without one behaves as before', async () => {
    expect((await order({}, 'short')).status).toBe(400);
    expect((await order({}, null)).status).toBe(201);
    expect((await order({}, null)).status).toBe(201);
    expect(await Order.countDocuments()).toBe(2);
  });

  it('opens one Razorpay order for an online order, and returns its payment again', async () => {
    stubRazorpay();
    const body = { paymentPlan: 'prepaid' };
    const [a, b] = await Promise.all([order(body), order(body)]);
    expect(a.status).toBe(201);
    expect(b.body._id).toBe(a.body._id);
    expect(b.body.payment.razorpayOrderId).toBe(a.body.payment.razorpayOrderId);
    expect(razorpayOrders).toBe(1);
    expect(await stock()).toBe(4);
  });

  it('lets a retry through when starting the payment failed', async () => {
    env.razorpay = { ...KEYS };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 500 }))
    );
    const failed = await order({ paymentPlan: 'prepaid' });
    expect(failed.status).toBe(502);
    expect(await stock()).toBe(5);

    stubRazorpay();
    const retried = await order({ paymentPlan: 'prepaid' });
    expect(retried.status).toBe(201);
    expect(retried.body._id).not.toBe(failed.body._id);
    expect(await stock()).toBe(4);
  });
});

describe('buying a gift card with an Idempotency-Key', () => {
  const purchase = {
    amount: 1000,
    buyerName: 'Mehak',
    buyerEmail: 'mehak@test.com',
    recipientName: 'Zoya',
    recipientEmail: 'zoya@test.com',
    deliverTo: 'recipient',
    message: '',
  };
  const buy = (body: Record<string, unknown> = purchase) =>
    request(app).post('/api/v1/gift-cards/purchases').set('Idempotency-Key', KEY).send(body);

  it('starts one purchase and one Razorpay order however often it is sent', async () => {
    stubRazorpay();
    const [a, b, c] = await Promise.all([buy(), buy(), buy()]);
    expect([a.status, b.status, c.status]).toEqual([201, 201, 201]);
    expect(new Set([a.body._id, b.body._id, c.body._id]).size).toBe(1);
    expect(b.body.payment.razorpayOrderId).toBe(a.body.payment.razorpayOrderId);
    expect(await GiftCardPurchase.countDocuments()).toBe(1);
    expect(razorpayOrders).toBe(1);
  });

  it('refuses the same key for a different gift card', async () => {
    stubRazorpay();
    expect((await buy()).status).toBe(201);
    const other = await buy({ ...purchase, amount: 2000 });
    expect(other.status).toBe(409);
    expect(other.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });
});
