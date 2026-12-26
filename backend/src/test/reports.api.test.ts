import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book from '../modules/books/book.model.js';
import Order from '../modules/orders/order.model.js';
import Counter from '../common/models/counter.js';
import { periodOf, startOfShopDay } from '../modules/reports/reports.service.js';
import { parseCsv } from '../common/utils/csv.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());
const ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };
let adminToken = '';
const admin = () => ({ Authorization: `Bearer ${adminToken}` });
const today = periodOf(new Date(), 'day');

const customer = {
  customerName: 'Mehak',
  customerPhone: '+91-9876543210',
  customerEmail: 'reader@test.com',
  addressLine: 'House 12',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
};

const placeAndPay = async (items: Array<{ id: string; quantity: number }>) => {
  const placed = await request(app)
    .post('/api/v1/orders')
    .send({
      items: items.map((item) => ({ itemType: 'book', itemId: item.id, quantity: item.quantity })),
      ...customer,
    });
  await request(app)
    .patch(`/api/v1/admin/orders/${placed.body._id as string}/payment`)
    .set(admin())
    .send({ paymentStatus: 'paid', method: 'upi' });
  return placed.body as { _id: string; orderNumber: string };
};

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
    // Gift cards, coupons and CSV exports are super-admin only.
    role: 'super_admin',
    isActive: true,
  });
  adminToken = (await request(app).post('/api/v1/admin/auth/login').send(ADMIN)).body
    .token as string;
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Promise.all([Book.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({})]);
});

describe('shop dates', () => {
  it('uses India time for day boundaries', () => {
    expect(startOfShopDay('2026-12-01').toISOString()).toBe('2026-11-30T18:30:00.000Z');
    // 20:00 UTC on 30 Nov is already 1 Dec in Srinagar.
    expect(periodOf(new Date('2026-11-30T20:00:00Z'), 'day')).toBe('2026-12-01');
    expect(periodOf(new Date('2026-11-30T20:00:00Z'), 'month')).toBe('2026-12');
  });
});

describe('sales report', () => {
  it('counts paid orders only, with best sellers', async () => {
    const [alchemist, rumi] = await Book.create(
      {
        title: { en: 'The Alchemist' },
        description: { en: 'x' },
        author: 'Coelho',
        price: 400,
        genre: 'fiction',
        language: 'english',
      },
      {
        title: { en: 'Rumi' },
        description: { en: 'x' },
        author: 'Rumi',
        price: 300,
        genre: 'poetry',
        language: 'english',
      }
    );
    const a = alchemist._id.toString();
    const r = rumi._id.toString();
    await placeAndPay([{ id: a, quantity: 2 }]);
    await placeAndPay([
      { id: a, quantity: 1 },
      { id: r, quantity: 1 },
    ]);
    // Placed but never paid: not revenue.
    await request(app)
      .post('/api/v1/orders')
      .send({ items: [{ itemType: 'book', itemId: r, quantity: 3 }], ...customer });

    const report = await request(app)
      .get('/api/v1/admin/reports/sales')
      .query({ from: today, to: today })
      .set(admin());
    expect(report.status).toBe(200);
    const paid = await Order.find({ paymentStatus: 'paid' }).lean();
    const revenue = paid.reduce((sum, order) => sum + order.total, 0);
    expect(report.body.totals).toMatchObject({ orders: 2, revenue, itemsSold: 4 });
    expect(report.body.series).toEqual([{ period: today, orders: 2, revenue }]);
    expect(report.body.bestSellers[0]).toMatchObject({
      title: 'The Alchemist',
      quantity: 3,
      revenue: 1200,
    });

    const bad = await request(app)
      .get('/api/v1/admin/reports/sales')
      .query({ from: '2026-12-05', to: '2026-12-01' })
      .set(admin());
    expect(bad.status).toBe(400);
  });
});

describe('CSV exports', () => {
  it('exports orders in the range and the stock list', async () => {
    const book = await Book.create({
      title: { en: 'Rumi, Selected' },
      description: { en: 'x' },
      author: 'Rumi',
      price: 300,
      genre: 'poetry',
      language: 'english',
      stock: 4,
    });
    const order = await placeAndPay([{ id: book._id.toString(), quantity: 1 }]);

    const orders = await request(app)
      .get('/api/v1/admin/reports/orders.csv')
      .query({ from: today, to: today })
      .set(admin());
    expect(orders.status).toBe(200);
    expect(orders.headers['content-disposition']).toContain(`orders-${today}-to-${today}.csv`);
    const rows = parseCsv(orders.text);
    expect(rows[0]![0]).toBe('order_number');
    expect(rows[1]![0]).toBe(order.orderNumber);
    expect(rows[1]).toContain('1 x Rumi, Selected');

    const stock = await request(app).get('/api/v1/admin/reports/stock.csv').set(admin());
    const stockRows = parseCsv(stock.text);
    expect(stockRows[1]).toEqual([
      'book',
      'Rumi, Selected',
      'Rumi',
      '300',
      '3',
      '2',
      'in_stock',
      'yes',
    ]);

    expect((await request(app).get('/api/v1/admin/reports/stock.csv')).status).toBe(401);
  });
});
