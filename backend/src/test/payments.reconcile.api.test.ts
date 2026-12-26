import { createHmac } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

// Outgoing email, captured: alerts, confirmations and gift cards.
const sentMail = vi.hoisted(() => [] as Array<{ to: string; subject: string; text: string }>);
const mail = vi.hoisted(() => ({ fails: false }));
vi.mock('../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async (message: { to: string; subject: string; text: string }) => {
    if (mail.fails) throw new Error('SMTP is down');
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
import StockMovement from '../modules/inventory/stockMovement.model.js';
import StoreSettings, { DEFAULT_SETTINGS } from '../modules/settings/settings.model.js';
import GiftCard from '../modules/gift-cards/giftCard.model.js';
import GiftCardPurchase from '../modules/gift-cards/giftCardPurchase.model.js';
import Alert from '../common/alerts/alert.model.js';
import { drainBackgroundTasks } from '../common/utils/backgroundTasks.js';
import {
  expireUnpaidOrders,
  PAYMENT_CHECK_ALERT_AFTER_MS,
} from '../modules/orders/order.payments.js';
import { reconcileOnlinePayments } from '../modules/payments/payment.reconcile.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// The payment check and the expiry job, against a stubbed Razorpay (test keys
// only; nothing here reaches Razorpay).

const app = await listenForTests(createApp());
const KEYS = { keyId: 'rzp_test_key', keySecret: 'test_secret', webhookSecret: 'hook_secret' };
const SHOP = 'shop@test.com';
let bookId = '';

type StubPayment = { id: string; order_id: string; status: string; amount?: number };
const realFetch = globalThis.fetch;
const razorpayCalls: Array<{ method: string; url: string }> = [];
// What Razorpay "has": by order (for the expiry check) and the account list.
let orderPayments: StubPayment[] = [];
let accountPayments: StubPayment[] = [];
let razorpayDown = false;
let nextOrderId = 1;

const stubRazorpay = () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (!url.startsWith('https://api.razorpay.com/')) return realFetch(input, init);
      const method = init?.method ?? 'GET';
      razorpayCalls.push({ method, url });
      const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
      if (method === 'POST' && url.endsWith('/orders')) {
        const body = JSON.parse(String(init!.body)) as { amount: number };
        return json({ id: `order_T${nextOrderId++}`, amount: body.amount, currency: 'INR' });
      }
      if (razorpayDown) return json({ error: { description: 'unavailable' } }, 503);
      if (url.includes('/orders/') && url.endsWith('/payments')) {
        const id = url.split('/orders/')[1]!.split('/')[0];
        return json({ items: orderPayments.filter((p) => p.order_id === id) });
      }
      if (url.includes('/payments?')) {
        const skip = Number(new URL(url).searchParams.get('skip'));
        return json({ items: skip === 0 ? accountPayments : [] });
      }
      return json({}, 404);
    })
  );
};

const customer = {
  customerName: 'Mehak',
  customerPhone: '+91-9876543210',
  customerEmail: 'mehak@test.com',
  addressLine: 'House 12',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
};
const placeOrder = async () => {
  const placed = await request(app)
    .post('/api/v1/orders')
    .send({ items: [{ itemType: 'book', itemId: bookId, quantity: 1 }], ...customer });
  expect(placed.status).toBe(201);
  return (await Order.findById(placed.body._id).lean())!;
};
const pastWindow = (id: unknown, ago = 1000) =>
  Order.updateOne({ _id: id }, { $set: { expiresAt: new Date(Date.now() - ago) } });
const stock = async () => (await Book.findById(bookId).lean())!.stock;
const webhook = (paymentId: string, orderId: string) => {
  const body = JSON.stringify({
    event: 'payment.captured',
    payload: { payment: { entity: { id: paymentId, order_id: orderId, status: 'captured' } } },
  });
  return request(app)
    .post('/api/v1/payments/razorpay/webhook')
    .set('Content-Type', 'application/json')
    .set(
      'X-Razorpay-Signature',
      createHmac('sha256', KEYS.webhookSecret).update(body).digest('hex')
    )
    .send(body);
};
const mailTo = (to: string) => sentMail.filter((mail) => mail.to === to);
const alertMail = () =>
  sentMail.filter((mail) => mail.to === SHOP && mail.subject.startsWith('Needs attention'));

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  env.razorpay = { ...KEYS };
  razorpayCalls.length = 0;
  sentMail.length = 0;
  mail.fails = false;
  orderPayments = [];
  accountPayments = [];
  razorpayDown = false;
  stubRazorpay();
  await Promise.all([
    Book.deleteMany({}),
    Order.deleteMany({}),
    Counter.deleteMany({}),
    StockMovement.deleteMany({}),
    StoreSettings.deleteMany({}),
    GiftCard.deleteMany({}),
    GiftCardPurchase.deleteMany({}),
    Alert.deleteMany({}),
  ]);
  await StoreSettings.findOneAndUpdate(
    { key: 'store' },
    {
      ...DEFAULT_SETTINGS,
      notificationEmail: SHOP,
      giftCards: { sellOnline: true, minAmount: 500, maxAmount: 5000 },
    },
    { upsert: true }
  );
  bookId = (
    await Book.create({
      title: { en: 'The Alchemist' },
      description: { en: 'x' },
      author: 'Coelho',
      price: 400,
      genre: 'fiction',
      language: 'english',
      stock: 3,
    })
  )._id.toString();
});

afterEach(async () => {
  await drainBackgroundTasks();
  env.razorpay = null;
  vi.unstubAllGlobals();
});

describe('expiring unpaid orders', () => {
  it('keeps an order waiting when Razorpay cannot be asked, and expires it on a later run', async () => {
    const order = await placeOrder();
    await pastWindow(order._id);
    expect(await stock()).toBe(2);

    razorpayDown = true;
    expect(await expireUnpaidOrders()).toBe(0);
    expect(await Order.findById(order._id).lean()).toMatchObject({ status: 'awaiting_payment' });
    expect(await stock()).toBe(2);
    // Not overdue long enough to alert yet.
    expect(await Alert.countDocuments()).toBe(0);

    razorpayDown = false;
    expect(await expireUnpaidOrders()).toBe(1);
    expect(await Order.findById(order._id).lean()).toMatchObject({ status: 'expired' });
    expect(await stock()).toBe(3);
  });

  it('alerts the shop once when an order could not be checked for hours', async () => {
    const order = await placeOrder();
    await pastWindow(order._id, PAYMENT_CHECK_ALERT_AFTER_MS + 60_000);
    razorpayDown = true;

    await expireUnpaidOrders();
    await expireUnpaidOrders();
    await drainBackgroundTasks();

    expect(await Order.findById(order._id).lean()).toMatchObject({ status: 'awaiting_payment' });
    expect(await Alert.countDocuments()).toBe(1);
    const alerts = alertMail();
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.subject).toContain(order.orderNumber);
  });

  it('waits for an authorised payment to be captured', async () => {
    const order = await placeOrder();
    await pastWindow(order._id);
    orderPayments = [{ id: 'pay_AUTH', order_id: order.gateway!.orderId!, status: 'authorized' }];

    expect(await expireUnpaidOrders()).toBe(0);
    expect(await Order.findById(order._id).lean()).toMatchObject({ status: 'awaiting_payment' });
  });
});

describe('the payment check', () => {
  it('records a payment an expired order missed, once, even alongside the webhook', async () => {
    const order = await placeOrder();
    const gatewayOrderId = order.gateway!.orderId!;
    await pastWindow(order._id);
    expect(await expireUnpaidOrders()).toBe(1);
    expect(await stock()).toBe(3);

    // The payment went through after all, and nothing recorded it.
    accountPayments = [{ id: 'pay_MISSED', order_id: gatewayOrderId, status: 'captured' }];
    const [first, second, hook] = await Promise.all([
      reconcileOnlinePayments(),
      reconcileOnlinePayments(),
      webhook('pay_MISSED', gatewayOrderId),
    ]);
    expect(hook.status).toBe(200);
    expect(first.repaired + second.repaired).toBeLessThanOrEqual(1);
    await drainBackgroundTasks();

    const stored = await Order.findById(order._id).lean();
    expect(stored).toMatchObject({
      status: 'placed',
      paymentStatus: 'paid',
      gateway: { paymentId: 'pay_MISSED' },
    });
    expect(stored!.internalNotes.filter((n) => n.text.includes('pay_MISSED'))).toHaveLength(1);
    // Stock taken back once: held, released by expiry, taken again.
    expect(await stock()).toBe(2);
    expect((await StockMovement.find().lean()).map((m) => m.reason)).toEqual([
      'order_placed',
      'order_expired',
      'order_paid',
    ]);
    // One confirmation for the customer.
    expect(mailTo('mehak@test.com')).toHaveLength(1);

    // A later run finds nothing to do.
    sentMail.length = 0;
    expect(await reconcileOnlinePayments()).toMatchObject({ checked: 1, repaired: 0 });
    await drainBackgroundTasks();
    expect(sentMail).toHaveLength(0);
    expect(razorpayCalls.some((call) => call.url.includes('/refund'))).toBe(false);
  });

  it('flags a second payment for an order that was already paid, without refunding', async () => {
    const order = await placeOrder();
    const gatewayOrderId = order.gateway!.orderId!;
    accountPayments = [{ id: 'pay_ONE', order_id: gatewayOrderId, status: 'captured' }];
    expect((await reconcileOnlinePayments()).repaired).toBe(1);

    accountPayments.push({ id: 'pay_TWO', order_id: gatewayOrderId, status: 'captured' });
    await reconcileOnlinePayments();
    await reconcileOnlinePayments();
    await drainBackgroundTasks();

    const stored = await Order.findById(order._id).lean();
    expect(stored).toMatchObject({
      paymentStatus: 'paid',
      needsAttention: true,
      gateway: { paymentId: 'pay_ONE' },
    });
    expect(stored!.attentionReason).toContain('pay_TWO');
    expect(await Alert.countDocuments({ _id: 'payment-review:pay_TWO' })).toBe(1);
    expect(alertMail()).toHaveLength(1);
    expect(await stock()).toBe(2);
    expect(razorpayCalls.some((call) => call.url.includes('/refund'))).toBe(false);
  });

  it('ignores payments for orders it does not know, and stops when Razorpay is down', async () => {
    accountPayments = [{ id: 'pay_ELSEWHERE', order_id: 'order_OTHER', status: 'captured' }];
    expect(await reconcileOnlinePayments()).toMatchObject({ checked: 1, unmatched: 1 });
    expect(await Alert.countDocuments()).toBe(0);

    razorpayDown = true;
    await expect(reconcileOnlinePayments()).rejects.toThrow('Payment provider error');
  });

  it('issues a paid gift card once, alongside the webhook', async () => {
    const started = await request(app).post('/api/v1/gift-cards/purchases').send({
      amount: 1000,
      buyerName: 'Mehak',
      buyerEmail: 'mehak@test.com',
      recipientName: 'Zoya',
      recipientEmail: 'zoya@test.com',
      deliverTo: 'recipient',
      message: '',
    });
    expect(started.status).toBe(201);
    const gatewayOrderId = started.body.payment.razorpayOrderId as string;
    accountPayments = [{ id: 'pay_GIFT', order_id: gatewayOrderId, status: 'captured' }];

    await Promise.all([
      reconcileOnlinePayments(),
      reconcileOnlinePayments(),
      webhook('pay_GIFT', gatewayOrderId),
    ]);
    await drainBackgroundTasks();

    expect(await GiftCard.countDocuments()).toBe(1);
    expect(await GiftCardPurchase.findById(started.body._id).lean()).toMatchObject({
      status: 'paid',
      paymentId: 'pay_GIFT',
    });
    expect(mailTo('zoya@test.com')).toHaveLength(1);
    expect(mailTo('mehak@test.com')).toHaveLength(1);
  });

  it('alerts once about a paid gift card that has no card', async () => {
    const purchase = await GiftCardPurchase.create({
      reference: 'GC-1001',
      amount: 1000,
      buyerName: 'Mehak',
      buyerEmail: 'mehak@test.com',
      deliverTo: 'buyer',
      status: 'paid',
      razorpayOrderId: 'order_GIFTSTUCK',
      paymentId: 'pay_STUCK',
      paidAt: new Date(Date.now() - 60 * 60 * 1000),
    });
    accountPayments = [{ id: 'pay_STUCK', order_id: 'order_GIFTSTUCK', status: 'captured' }];

    expect((await reconcileOnlinePayments()).needsReview).toBe(1);
    await reconcileOnlinePayments();
    await drainBackgroundTasks();

    expect(await GiftCard.countDocuments()).toBe(0);
    expect(await Alert.countDocuments({ _id: 'gift-card-unissued:GC-1001' })).toBe(1);
    const alerts = alertMail();
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.text).toContain(purchase.reference);
  });

  it('still records a paid order and issues a paid gift card when email is down', async () => {
    const order = await placeOrder();
    const started = await request(app).post('/api/v1/gift-cards/purchases').send({
      amount: 1000,
      buyerName: 'Mehak',
      buyerEmail: 'mehak@test.com',
      recipientName: 'Zoya',
      recipientEmail: 'zoya@test.com',
      deliverTo: 'recipient',
      message: '',
    });
    await drainBackgroundTasks();
    sentMail.length = 0;
    mail.fails = true;

    const sign = (orderId: string, paymentId: string) =>
      createHmac('sha256', KEYS.keySecret).update(`${orderId}|${paymentId}`).digest('hex');
    const orderHook = await webhook('pay_NOMAIL', order.gateway!.orderId!);
    const giftConfirm = await request(app)
      .post(`/api/v1/gift-cards/purchases/${started.body._id as string}/confirm`)
      .send({
        razorpay_order_id: started.body.payment.razorpayOrderId,
        razorpay_payment_id: 'pay_GIFTNOMAIL',
        razorpay_signature: sign(started.body.payment.razorpayOrderId, 'pay_GIFTNOMAIL'),
      });
    await drainBackgroundTasks();

    expect(orderHook.status).toBe(200);
    expect(await Order.findById(order._id).lean()).toMatchObject({
      status: 'placed',
      paymentStatus: 'paid',
    });
    expect(giftConfirm.status).toBe(200);
    expect(giftConfirm.body.code).toMatch(/^GIFT-/);
    expect(await GiftCard.countDocuments()).toBe(1);
    expect(sentMail).toHaveLength(0);
  });
});
