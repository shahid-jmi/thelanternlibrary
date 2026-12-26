import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';

vi.mock('../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async () => undefined),
  sendPasswordResetEmail: vi.fn(async () => undefined),
}));

import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book from '../modules/books/book.model.js';
import { maskGiftCardCodesInText } from '../modules/gift-cards/giftCard.mask.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// What a normal admin may and may not do with money and customer lists, and
// that gift card codes reach them only shortened.
const app = await listenForTests(createApp());
const SUPER = { email: 'super@roles.test', password: 'super-secret-1' };
const NORMAL = { email: 'normal@roles.test', password: 'normal-secret-1' };

let superAuth: Record<string, string>;
let normalAuth: Record<string, string>;
let bookId: string;

const signIn = async (credentials: { email: string; password: string }) => {
  const response = await request(app).post('/api/v1/admin/auth/login').send(credentials);
  return { Authorization: `Bearer ${response.body.token as string}` };
};

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create(
    {
      email: SUPER.email,
      passwordHash: await hashPassword(SUPER.password),
      role: 'super_admin',
      isActive: true,
    },
    {
      email: NORMAL.email,
      passwordHash: await hashPassword(NORMAL.password),
      role: 'admin',
      isActive: true,
    }
  );
  superAuth = await signIn(SUPER);
  normalAuth = await signIn(NORMAL);
  const book = await Book.create({
    title: { en: 'The Alchemist' },
    description: { en: 'A shepherd boy.' },
    author: 'Paulo Coelho',
    price: 500,
    genre: 'fiction',
    language: 'english',
    stock: 5,
  });
  bookId = book._id.toString();
});

afterAll(async () => {
  await stopTestDatabase();
});

const someId = '64b000000000000000000001';

describe('super-admin only actions', () => {
  it.each([
    ['post', '/api/v1/admin/gift-cards'],
    ['patch', `/api/v1/admin/gift-cards/${someId}`],
    ['post', `/api/v1/admin/gift-cards/${someId}/resend`],
    ['post', '/api/v1/admin/coupons'],
    ['put', `/api/v1/admin/coupons/${someId}`],
    ['delete', `/api/v1/admin/coupons/${someId}`],
    ['get', '/api/v1/admin/newsletter/export.csv'],
    ['get', '/api/v1/admin/reports/orders.csv'],
  ] as const)('refuses %s %s to a normal admin', async (method, path) => {
    const response = await request(app)[method](path).set(normalAuth).send({});
    expect(response.status).toBe(403);
  });

  it.each([
    ['post', '/api/v1/admin/gift-cards'],
    ['post', '/api/v1/admin/coupons'],
    ['get', '/api/v1/admin/newsletter/export.csv'],
    ['get', '/api/v1/admin/reports/orders.csv'],
  ] as const)('lets a super admin reach %s %s', async (method, path) => {
    const response = await request(app)[method](path).set(superAuth).send({});
    // An empty body fails validation; the CSVs answer 200. Never 403.
    expect(response.status).not.toBe(403);
  });

  it('still lets a normal admin record payments and refunds', async () => {
    const response = await request(app)
      .patch(`/api/v1/admin/orders/${someId}/payment`)
      .set(normalAuth)
      .send({ paymentStatus: 'refunded' });
    expect(response.status).toBe(404); // reached the order lookup, not refused
  });

  it('still lets a normal admin read the gift card and coupon lists', async () => {
    expect((await request(app).get('/api/v1/admin/gift-cards').set(normalAuth)).status).toBe(200);
    expect((await request(app).get('/api/v1/admin/coupons').set(normalAuth)).status).toBe(200);
  });
});

describe('gift card codes', () => {
  it('shortens codes to their last four characters', () => {
    expect(maskGiftCardCodesInText('Paid in full by gift card GIFT-7KQ4-M9XR')).toBe(
      'Paid in full by gift card GIFT-****-M9XR'
    );
    expect(maskGiftCardCodesInText('no code here')).toBe('no code here');
  });

  it('shows normal admins only the last four characters, in lists and orders', async () => {
    const issued = await request(app)
      .post('/api/v1/admin/gift-cards')
      .set(superAuth)
      .send({ value: 2000, sendEmail: false });
    expect(issued.status).toBe(201);
    const code = issued.body.code as string;
    const masked = `GIFT-****-${code.slice(-4)}`;

    const superList = await request(app).get('/api/v1/admin/gift-cards').set(superAuth);
    expect(superList.body.items[0].code).toBe(code);
    const normalList = await request(app).get('/api/v1/admin/gift-cards').set(normalAuth);
    expect(normalList.body.items[0].code).toBe(masked);

    // An order paid in full by the card: its code is on the order and in its history.
    const placed = await request(app)
      .post('/api/v1/orders')
      .send({
        items: [{ itemType: 'book', itemId: bookId, quantity: 1 }],
        customerName: 'Mehak',
        customerPhone: '+91-9876543210',
        customerEmail: 'mehak@roles.test',
        addressLine: 'House 12, Lane 3',
        locality: 'Rajbagh',
        city: 'Srinagar',
        state: 'Jammu and Kashmir',
        pincode: '190001',
        giftCardCode: code,
      });
    expect(placed.status).toBe(201);
    const orderId = placed.body._id as string;

    const superOrder = await request(app).get(`/api/v1/admin/orders/${orderId}`).set(superAuth);
    expect(superOrder.body.giftCardCode).toBe(code);

    const normalOrder = await request(app).get(`/api/v1/admin/orders/${orderId}`).set(normalAuth);
    expect(normalOrder.status).toBe(200);
    const text = JSON.stringify(normalOrder.body);
    expect(text).not.toContain(code);
    expect(normalOrder.body.giftCardCode).toBe(masked);

    const list = await request(app).get('/api/v1/admin/orders').set(normalAuth);
    expect(JSON.stringify(list.body)).not.toContain(code);
  });
});
