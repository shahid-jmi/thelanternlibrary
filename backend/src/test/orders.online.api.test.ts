import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import type { Types } from 'mongoose';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book, { type BookLean } from '../modules/books/book.model.js';
import Order from '../modules/orders/order.model.js';
import StockMovement from '../modules/inventory/stockMovement.model.js';
import Counter from '../common/models/counter.js';
import StoreSettings from '../modules/settings/settings.model.js';
import * as orderService from '../modules/orders/order.service.js';
import type { CreateOrderInput } from '../modules/orders/order.validators.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Online orders hold stock from the moment they are placed and release it if
// the payment window runs out. Checkout still creates WhatsApp orders until the
// payment gateway is wired in, so these tests place online orders through the
// service directly.

const app = await listenForTests(createApp());
const ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };
let token = '';
let alchemist: BookLean;
let untracked: BookLean;

const auth = () => ({ Authorization: `Bearer ${token}` });

const customer = {
  customerName: 'Mehak',
  customerPhone: '+91-9876543210',
  customerEmail: 'reader@test.com',
  addressLine: 'House 12, Lane 3',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
};

const payload = (book: BookLean, quantity: number, extra: BookLean[] = []): CreateOrderInput =>
  ({
    ...customer,
    items: [book, ...extra].map((b, index) => ({
      itemType: 'book',
      itemId: b._id.toString(),
      quantity: index === 0 ? quantity : 1,
    })),
  }) as CreateOrderInput;

const placeOnline = (quantity = 2, extra: BookLean[] = []) =>
  orderService.createOrder(payload(alchemist, quantity, extra), null, 'online');

const stockOf = async (id: Types.ObjectId) => (await Book.findById(id).lean())?.stock;
const reasons = async () =>
  (await StockMovement.find().sort({ createdAt: 1 }).lean()).map((m) => [m.reason, m.delta]);
const pastWindow = (id: Types.ObjectId | string) =>
  Order.updateOne({ _id: id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });

const markPaid = (id: string) =>
  request(app)
    .patch(`/api/v1/admin/orders/${id}/payment`)
    .set(auth())
    .send({ paymentStatus: 'paid', method: 'upi' });

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
    role: 'admin',
    isActive: true,
  });
  token = (await request(app).post('/api/v1/admin/auth/login').send(ADMIN)).body.token as string;
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Promise.all([
    Order.deleteMany({}),
    Book.deleteMany({}),
    StockMovement.deleteMany({}),
    Counter.deleteMany({}),
    StoreSettings.deleteMany({}),
  ]);
  const base = {
    description: { en: 'A book.' },
    author: 'An Author',
    genre: 'fiction',
    language: 'english',
    coverImage: { url: 'https://covers.test.example.com/x.webp', key: null },
  };
  const [a, u] = await Book.create(
    { ...base, title: { en: 'The Alchemist' }, price: 400, stock: 3 },
    { ...base, title: { en: 'Untracked' }, price: 100, stock: null }
  );
  alchemist = a!.toObject() as unknown as BookLean;
  untracked = u!.toObject() as unknown as BookLean;
});

describe('Placing an online order', () => {
  it('holds the stock and waits for payment', async () => {
    const before = Date.now();
    const order = await placeOnline(2, [untracked]);

    expect(order.status).toBe('awaiting_payment');
    expect(order.paymentStatus).toBe('unpaid');
    expect(order.accessToken).toMatch(/^[A-Za-z0-9_-]{32}$/);
    const windowMs = new Date(order.expiresAt!).getTime() - before;
    expect(windowMs).toBeGreaterThan(29 * 60 * 1000);
    expect(windowMs).toBeLessThanOrEqual(31 * 60 * 1000);

    expect(await stockOf(alchemist._id)).toBe(1);
    expect(await reasons()).toEqual([['order_placed', -2]]);

    const stored = await Order.findById(order._id).lean();
    expect(stored!.channel).toBe('online');
    expect(stored!.items.map((item) => item.stockDeducted)).toEqual([true, false]);
    // Only the hash of the private link token is stored.
    expect(stored!.accessTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(stored)).not.toContain(order.accessToken);
  });

  it('refuses a second order for stock that is already held', async () => {
    await placeOnline(2);
    await expect(placeOnline(2)).rejects.toMatchObject({ statusCode: 409 });
    expect(await stockOf(alchemist._id)).toBe(1);
    expect(await Order.countDocuments()).toBe(1);
  });

  it('keeps unpaid online orders out of the usual admin views and dashboard', async () => {
    const order = await placeOnline();
    const list = async (view: string) =>
      (await request(app).get(`/api/v1/admin/orders?view=${view}`).set(auth())).body.orders.map(
        (o: { _id: string }) => o._id
      );

    expect(await list('all')).toEqual([]);
    expect(await list('to_ship')).toEqual([]);
    expect(await list('unpaid')).toEqual([]);
    expect(await list('awaiting_payment')).toEqual([order._id.toString()]);

    const dashboard = await request(app).get('/api/v1/admin/dashboard').set(auth());
    expect(dashboard.body.orders.placedToday).toBe(0);
  });

  it('refuses to take a pay-first order when online payment is not set up', async () => {
    orderService.allowManualPrepaidOrders(false);
    try {
      const res = await request(app).post('/api/v1/orders').send(payload(alchemist, 2));

      expect(res.status).toBe(503);
      expect(res.body.message).toMatch(/online payment is not available/i);
      expect(await Order.countDocuments()).toBe(0);
      expect(await stockOf(alchemist._id)).toBe(3);
    } finally {
      orderService.allowManualPrepaidOrders(true);
    }
  });

  it('places a pay-later order for the test suite without holding stock', async () => {
    // Only tests can still do this, to cover the admin's manual payment
    // recording; customers are refused (see above).
    const res = await request(app).post('/api/v1/orders').send(payload(alchemist, 2));

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('placed');
    expect(res.body.expiresAt).toBeNull();
    expect(typeof res.body.accessToken).toBe('string');
    expect(await stockOf(alchemist._id)).toBe(3);
  });
});

describe('Payment window expiry', () => {
  it('expires an unpaid order and puts its stock back', async () => {
    const order = await placeOnline(2, [untracked]);
    await pastWindow(order._id);

    expect(await orderService.expireUnpaidOrders()).toBe(1);

    const stored = await Order.findById(order._id).lean();
    expect(stored!.status).toBe('expired');
    expect(stored!.expiresAt).toBeNull();
    expect(stored!.items.every((item) => !item.stockDeducted)).toBe(true);
    expect(stored!.statusHistory.map((e) => e.status)).toEqual(['awaiting_payment', 'expired']);
    expect(await stockOf(alchemist._id)).toBe(3);
    expect(await reasons()).toEqual([
      ['order_placed', -2],
      ['order_expired', 2],
    ]);

    // Running again changes nothing.
    expect(await orderService.expireUnpaidOrders()).toBe(0);
    expect(await stockOf(alchemist._id)).toBe(3);
  });

  it('leaves orders inside their window alone', async () => {
    await placeOnline();
    expect(await orderService.expireUnpaidOrders()).toBe(0);
    expect(await stockOf(alchemist._id)).toBe(1);
  });

  it('never expires an order that was paid first', async () => {
    const order = await placeOnline();
    expect((await markPaid(order._id.toString())).status).toBe(200);
    await pastWindow(order._id);

    expect(await orderService.expireUnpaidOrders()).toBe(0);
    expect((await Order.findById(order._id).lean())!.status).toBe('placed');
    expect(await stockOf(alchemist._id)).toBe(1);
  });
});

describe('Recording payment on an online order', () => {
  it('moves it to placed without taking the held stock twice', async () => {
    const order = await placeOnline();
    const res = await markPaid(order._id.toString());

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('placed');
    expect(res.body.paymentStatus).toBe('paid');
    expect(res.body.expiresAt).toBeNull();
    expect(res.body.needsAttention).toBe(false);
    expect(await stockOf(alchemist._id)).toBe(1);
    expect(await reasons()).toEqual([['order_placed', -2]]);
  });

  it('takes the stock again for a payment that arrives after expiry', async () => {
    const order = await placeOnline();
    await pastWindow(order._id);
    await orderService.expireUnpaidOrders();

    const res = await markPaid(order._id.toString());
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('placed');
    expect(res.body.needsAttention).toBe(false);
    expect(await stockOf(alchemist._id)).toBe(1);
    expect(res.body.items[0].stockDeducted).toBe(true);
  });

  it('flags a late payment when the stock has gone in the meantime', async () => {
    const order = await placeOnline(2);
    await pastWindow(order._id);
    await orderService.expireUnpaidOrders();
    await placeOnline(3); // someone else holds every copy now

    const res = await markPaid(order._id.toString());
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('placed');
    expect(res.body.paymentStatus).toBe('paid');
    expect(res.body.needsAttention).toBe(true);
    expect(res.body.stockPending).toBe(true);
    expect(await stockOf(alchemist._id)).toBe(0);
  });

  it('cannot change the delivery charge of an online order', async () => {
    const order = await placeOnline();
    const res = await request(app)
      .patch(`/api/v1/admin/orders/${order._id.toString()}/delivery-charge`)
      .set(auth())
      .send({ deliveryCharge: 0 });
    expect(res.status).toBe(400);
  });
});

describe('Cancelling an online order awaiting payment', () => {
  it('releases the held stock', async () => {
    const order = await placeOnline();
    const res = await request(app)
      .patch(`/api/v1/admin/orders/${order._id.toString()}/status`)
      .set(auth())
      .send({ status: 'cancelled' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelled');
    expect(res.body.expiresAt).toBeNull();
    expect(await stockOf(alchemist._id)).toBe(3);
    expect(await orderService.expireUnpaidOrders()).toBe(0);
  });

  it('cannot be marked packed before it is paid', async () => {
    const order = await placeOnline();
    const res = await request(app)
      .patch(`/api/v1/admin/orders/${order._id.toString()}/status`)
      .set(auth())
      .send({ status: 'packed' });
    expect(res.status).toBe(400);
  });
});

describe('Guest order link', () => {
  it('shows the order to whoever has the token, and nobody else', async () => {
    const order = await placeOnline();
    const url = `/api/v1/orders/${order._id.toString()}`;

    const ok = await request(app).get(url).query({ token: order.accessToken });
    expect(ok.status).toBe(200);
    expect(ok.body.orderNumber).toBe(order.orderNumber);
    expect(ok.body.status).toBe('awaiting_payment');
    expect(ok.body.expiresAt).toBeTruthy();
    expect(ok.body.internalNotes).toBeUndefined();

    const wrong = await request(app)
      .get(url)
      .query({ token: 'x'.repeat(32) });
    expect(wrong.status).toBe(404);

    const missing = await request(app).get(url);
    expect(missing.status).toBe(400);
  });

  it('treats an order without a token (placed before links existed) as not found', async () => {
    const order = await placeOnline();
    await Order.updateOne({ _id: order._id }, { $set: { accessTokenHash: null } });
    const res = await request(app)
      .get(`/api/v1/orders/${order._id.toString()}`)
      .query({ token: order.accessToken });
    expect(res.status).toBe(404);
  });
});
