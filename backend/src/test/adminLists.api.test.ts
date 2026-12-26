import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book from '../modules/books/book.model.js';
import Product from '../modules/products/product.model.js';
import Category from '../modules/categories/category.model.js';
import Coupon from '../modules/coupons/coupon.model.js';
import GiftCard from '../modules/gift-cards/giftCard.model.js';
import StoreSettings from '../modules/settings/settings.model.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// The admin lists that grow come a page at a time, and their search and
// filters run in the database, so they still find every record.

const app = await listenForTests(createApp());
const ADMIN = { email: 'super@test.com', password: 'super-secret-1' };
let token = '';
const get = (path: string, query: Record<string, string | number> = {}) =>
  request(app).get(`/api/v1/admin${path}`).query(query).set('Authorization', `Bearer ${token}`);

const book = (n: number, extra: Record<string, unknown> = {}) => ({
  title: { en: `Book ${String(n).padStart(2, '0')}` },
  description: { en: 'x' },
  author: 'Author',
  price: 100,
  genre: 'fiction',
  language: 'english',
  stock: 10,
  ...extra,
});

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
    role: 'super_admin',
    isActive: true,
  });
  token = (await request(app).post('/api/v1/admin/auth/login').send(ADMIN)).body.token as string;
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Promise.all([
    Book.deleteMany({}),
    Product.deleteMany({}),
    Category.deleteMany({}),
    Coupon.deleteMany({}),
    GiftCard.deleteMany({}),
    StoreSettings.deleteMany({}),
  ]);
});

describe('admin book and product lists', () => {
  it('pages books, and searches and filters across every page', async () => {
    // Created oldest first: the newest (Book 30) leads the list.
    for (let n = 1; n <= 30; n += 1) {
      await Book.create(
        book(n, n === 2 ? { author: 'Needle Writer', genre: 'poetry', isFeatured: true } : {})
      );
    }
    const first = await get('/books');
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ total: 30, page: 1, pageSize: 25 });
    expect(first.body.items).toHaveLength(25);
    expect(first.body.items[0].title.en).toBe('Book 30');
    const second = await get('/books', { page: 2 });
    expect(second.body.items).toHaveLength(5);

    // Book 02 is on page 2 by default, yet search and filters find it.
    expect((await get('/books', { search: 'needle' })).body).toMatchObject({ total: 1 });
    expect((await get('/books', { genre: 'poetry' })).body.items[0].title.en).toBe('Book 02');
    expect((await get('/books', { status: 'featured' })).body.total).toBe(1);
    expect((await get('/books', { pageSize: 101 })).status).toBe(400);

    const one = await get(`/books/${second.body.items[0]._id as string}`);
    expect(one.status).toBe(200);
    expect(one.body.title.en).toBe(second.body.items[0].title.en);
  });

  it('pages products and filters them by category', async () => {
    const [notebooks, pens] = await Promise.all([
      Category.create({ name: { en: 'Notebooks' }, slug: 'notebooks' }),
      Category.create({ name: { en: 'Pens' }, slug: 'pens' }),
    ]);
    for (let n = 1; n <= 3; n += 1) {
      await Product.create({
        name: { en: `Notebook ${n}` },
        description: { en: 'x' },
        category: notebooks._id,
        price: 100,
      });
    }
    await Product.create({
      name: { en: 'Pen' },
      description: { en: 'x' },
      category: pens._id,
      price: 50,
    });

    const list = await get('/products', { pageSize: 2 });
    expect(list.body).toMatchObject({ total: 4, pageSize: 2 });
    expect(list.body.items).toHaveLength(2);
    expect(list.body.items[0].category.name.en).toBeDefined();
    const byCategory = await get('/products', { category: pens._id.toString() });
    expect(byCategory.body.items.map((p: { name: { en: string } }) => p.name.en)).toEqual(['Pen']);
    const one = await get(`/products/${byCategory.body.items[0]._id as string}`);
    expect(one.body.name.en).toBe('Pen');
  });
});

describe('coupons and gift cards', () => {
  it('pages coupons and searches their codes', async () => {
    for (let n = 1; n <= 27; n += 1) {
      await Coupon.create({ code: `CODE${n}`, discountType: 'percent', value: 5 });
    }
    await Coupon.create({
      code: 'DIWALI',
      discountType: 'percent',
      value: 10,
      description: 'Festival',
    });
    const list = await get('/coupons');
    expect(list.body).toMatchObject({ total: 28, page: 1 });
    expect(list.body.items).toHaveLength(25);
    expect((await get('/coupons', { search: 'festival' })).body.items[0].code).toBe('DIWALI');
    const id = (await get('/coupons', { search: 'diwali' })).body.items[0]._id as string;
    expect((await get(`/coupons/${id}`)).body.code).toBe('DIWALI');
  });

  it('pages gift cards and finds one by its last four characters or recipient', async () => {
    const expiresAt = new Date(Date.now() + 365 * 864e5);
    for (let n = 0; n < 26; n += 1) {
      await GiftCard.create({
        code: `GIFT-AAAA-B${'BCDEFGHJKLMNPQRSTUVWXYZ23456789'[n]}BB`,
        initialValue: 500,
        balance: 500,
        expiresAt,
      });
    }
    await GiftCard.create({
      code: 'GIFT-QWER-TYUP',
      initialValue: 500,
      balance: 500,
      expiresAt,
      recipientName: 'Zoya',
    });
    const list = await get('/gift-cards');
    expect(list.body.total).toBe(27);
    expect(list.body.items).toHaveLength(25);
    expect((await get('/gift-cards', { search: 'tyup' })).body.items[0].code).toBe(
      'GIFT-QWER-TYUP'
    );
    expect((await get('/gift-cards', { search: 'qwer-tyup' })).body.total).toBe(1);
    expect((await get('/gift-cards', { search: 'zoya' })).body.total).toBe(1);
  });
});

describe('the stock tab', () => {
  it('pages every item and finds low and out-of-stock ones on any page', async () => {
    for (let n = 1; n <= 30; n += 1) {
      await Book.create(book(n, { stock: n === 29 ? 0 : n === 3 ? 1 : n === 17 ? null : 20 }));
    }
    const category = await Category.create({ name: { en: 'Pens' }, slug: 'pens' });
    await Product.create({
      name: { en: 'Pen' },
      description: { en: 'x' },
      category: category._id,
      price: 50,
      stock: 2,
      lowStockThreshold: 5,
    });

    const all = await get('/inventory', { status: 'all' });
    expect(all.body).toMatchObject({ total: 31, page: 1, pageSize: 25 });
    expect(all.body.items).toHaveLength(25);
    // Books first, by title; then products.
    expect(all.body.items[0].title).toBe('Book 01');
    expect((await get('/inventory', { status: 'all', page: 2 })).body.items.at(-1).title).toBe(
      'Pen'
    );

    const attention = await get('/inventory', { status: 'attention' });
    expect(attention.body.items.map((i: { title: string }) => i.title)).toEqual([
      'Book 03',
      'Book 29',
      'Pen',
    ]);
    expect((await get('/inventory', { status: 'out' })).body.total).toBe(1);
    expect((await get('/inventory', { status: 'untracked' })).body.items[0].title).toBe('Book 17');
    expect((await get('/inventory', { status: 'all', search: 'pens' })).body.total).toBe(1);
    expect((await get('/inventory', { status: 'all', itemType: 'product' })).body.total).toBe(1);

    const dashboard = await get('/dashboard');
    expect(dashboard.body.stock).toEqual({ lowStock: 2, outOfStock: 1 });
  });
});
