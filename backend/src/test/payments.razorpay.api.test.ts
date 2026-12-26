import { createHmac } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import env from '../config/env.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book from '../modules/books/book.model.js';
import Order from '../modules/orders/order.model.js';
import Counter from '../common/models/counter.js';
import StockMovement from '../modules/inventory/stockMovement.model.js';
import { expireUnpaidOrders } from '../modules/orders/order.service.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Razorpay's API is stubbed: these tests check our side of the conversation
// (amounts, signatures, what gets recorded), not Razorpay itself.

const app = await listenForTests(createApp());
const KEYS = { keyId: 'rzp_test_key', keySecret: 'test_secret', webhookSecret: 'hook_secret' };
const ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };
let adminToken = '';
let bookId = '';

const realFetch = globalThis.fetch;
const razorpayCalls: Array<{ method: string; url: string; body: unknown }> = [];
let capturedPayments: Array<{ id: string; status: string }> = [];

const stubRazorpay = () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (!url.startsWith('https://api.razorpay.com/')) return realFetch(input, init);
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      razorpayCalls.push({ method: init?.method ?? 'GET', url, body });
      const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200 });
      if (url.endsWith('/orders') && init?.method === 'POST') {
        return json({
          id: 'order_TEST123',
          amount: body.amount,
          currency: 'INR',
          status: 'created',
        });
      }
      if (url.includes('/payments') && url.includes('/orders/')) {
        return json({ items: capturedPayments });
      }
      if (url.endsWith('/refund'))
        return json({ id: 'rfnd_TEST', amount: body.amount, status: 'processed' });
      return new Response('{}', { status: 404 });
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
const placeOrder = () =>
  request(app)
    .post('/api/v1/orders')
    .send({ items: [{ itemType: 'book', itemId: bookId, quantity: 1 }], ...customer });

const sign = (orderId: string, paymentId: string) =>
  createHmac('sha256', KEYS.keySecret).update(`${orderId}|${paymentId}`).digest('hex');

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
    role: 'admin',
    isActive: true,
  });
  adminToken = (await request(app).post('/api/v1/admin/auth/login').send(ADMIN)).body
    .token as string;
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  env.razorpay = { ...KEYS };
  razorpayCalls.length = 0;
  capturedPayments = [];
  stubRazorpay();
  await Promise.all([
    Book.deleteMany({}),
    Order.deleteMany({}),
    Counter.deleteMany({}),
    StockMovement.deleteMany({}),
  ]);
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

afterEach(() => {
  env.razorpay = null;
  vi.unstubAllGlobals();
});

describe('paying online with Razorpay', () => {
  it('opens a Razorpay order for the total, holds stock, and accepts only a signed payment', async () => {
    expect((await request(app).get('/api/v1/settings')).body.onlinePayments).toBe(true);

    const placed = await placeOrder();
    expect(placed.status).toBe(201);
    const stored = await Order.findById(placed.body._id).lean();
    expect(stored).toMatchObject({ channel: 'online', status: 'awaiting_payment' });
    expect(razorpayCalls[0]).toMatchObject({
      method: 'POST',
      body: { amount: stored!.total * 100, currency: 'INR', receipt: stored!.orderNumber },
    });
    expect(placed.body.payment).toMatchObject({
      keyId: KEYS.keyId,
      razorpayOrderId: 'order_TEST123',
      amount: stored!.total * 100,
    });
    expect((await Book.findById(bookId).lean())!.stock).toBe(2);

    const token = placed.body.accessToken as string;
    const confirm = (signature: string) =>
      request(app)
        .post(`/api/v1/orders/${placed.body._id as string}/payment/confirm`)
        .query({ token })
        .send({
          razorpay_order_id: 'order_TEST123',
          razorpay_payment_id: 'pay_TEST1',
          razorpay_signature: signature,
        });

    const waiting = await request(app)
      .get(`/api/v1/orders/${placed.body._id as string}`)
      .query({ token });
    expect(waiting.body).toMatchObject({ status: 'awaiting_payment', canPayOnline: true });

    expect((await confirm('forged')).status).toBe(400);
    const ok = await confirm(sign('order_TEST123', 'pay_TEST1'));
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ status: 'placed', paymentStatus: 'paid', canPayOnline: false });
    const paid = await Order.findById(placed.body._id).lean();
    expect(paid).toMatchObject({ paymentMethod: 'online', gateway: { paymentId: 'pay_TEST1' } });

    // Confirming twice changes nothing.
    expect((await confirm(sign('order_TEST123', 'pay_TEST1'))).status).toBe(200);
  });

  it('records a payment from a signed webhook, and refuses unsigned ones', async () => {
    const placed = await placeOrder();
    const event = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: { entity: { id: 'pay_HOOK', order_id: 'order_TEST123', status: 'captured' } },
      },
    });
    const hook = (signature: string) =>
      request(app)
        .post('/api/v1/payments/razorpay/webhook')
        .set('Content-Type', 'application/json')
        .set('X-Razorpay-Signature', signature)
        .send(event);

    expect((await hook('nope')).status).toBe(400);
    const signature = createHmac('sha256', KEYS.webhookSecret).update(event).digest('hex');
    expect((await hook(signature)).status).toBe(200);
    expect(await Order.findById(placed.body._id).lean()).toMatchObject({
      paymentStatus: 'paid',
      gateway: { paymentId: 'pay_HOOK' },
    });
  });

  it('asks Razorpay before expiring, and refunds through it', async () => {
    const placed = await placeOrder();
    await Order.updateOne(
      { _id: placed.body._id },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    capturedPayments = [{ id: 'pay_LATE', status: 'captured' }];
    await expireUnpaidOrders();
    expect(await Order.findById(placed.body._id).lean()).toMatchObject({
      status: 'placed',
      paymentStatus: 'paid',
    });

    await request(app)
      .patch(`/api/v1/admin/orders/${placed.body._id as string}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'cancelled' });
    const refunded = await request(app)
      .patch(`/api/v1/admin/orders/${placed.body._id as string}/payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ paymentStatus: 'refunded', refundAmount: 100 });
    expect(refunded.status).toBe(200);
    const refundCall = razorpayCalls.find((call) => call.url.endsWith('/payments/pay_LATE/refund'));
    expect(refundCall?.body).toMatchObject({ amount: 10000 });
    expect(refunded.body.internalNotes.at(-1).text).toContain('rfnd_TEST');
  });

  it('falls back to WhatsApp ordering when the keys are not set', async () => {
    env.razorpay = null;
    const placed = await placeOrder();
    expect(placed.body.payment).toBeNull();
    expect((await Order.findById(placed.body._id).lean())!.channel).toBe('whatsapp');
    expect(razorpayCalls).toHaveLength(0);
  });
});
