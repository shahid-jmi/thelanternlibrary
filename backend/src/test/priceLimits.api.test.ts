import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// A slipped finger in the admin shouldn't reach a customer's total.
const app = await listenForTests(createApp());
const ADMIN = { email: 'prices@test.com', password: 'prices-secret-1' };
let auth: Record<string, string>;

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
    role: 'admin',
    isActive: true,
  });
  const login = await request(app).post('/api/v1/admin/auth/login').send(ADMIN);
  auth = { Authorization: `Bearer ${login.body.token as string}` };
});

afterAll(async () => {
  await stopTestDatabase();
});

const bookForm = (price: string, compareAtPrice = '') =>
  request(app)
    .post('/api/v1/admin/books')
    .set(auth)
    .field('title', JSON.stringify({ en: 'The Alchemist' }))
    .field('description', JSON.stringify({ en: 'A shepherd boy.' }))
    .field('author', 'Paulo Coelho')
    .field('price', price)
    .field('compareAtPrice', compareAtPrice)
    .field('genre', 'fiction')
    .field('language', 'english');

describe('price limits', () => {
  it('refuses a price over ₹10,00,000', async () => {
    const response = await bookForm('2000000');
    expect(response.status).toBe(400);
    expect(response.body.details).toEqual([
      { path: 'price', msg: 'Price must be at most ₹10,00,000' },
    ]);
  });

  it('refuses an original price over the cap', async () => {
    const response = await bookForm('400', '5000000');
    expect(response.status).toBe(400);
    expect(response.body.details[0].path).toBe('compareAtPrice');
  });

  it('accepts a price at the cap', async () => {
    expect((await bookForm('1000000')).status).toBe(201);
  });

  it('refuses a delivery charge over ₹1,00,000', async () => {
    const response = await request(app)
      .patch('/api/v1/admin/orders/64b000000000000000000001/delivery-charge')
      .set(auth)
      .send({ deliveryCharge: 200000 });
    expect(response.status).toBe(400);
    expect(response.body.details[0].msg).toBe('Delivery charge must be at most ₹1,00,000');
  });
});
