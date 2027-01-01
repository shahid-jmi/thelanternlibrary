import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import { signUpConfirmed } from './customerSession.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book, { type BookLean } from '../modules/books/book.model.js';
import Category from '../modules/categories/category.model.js';
import Product from '../modules/products/product.model.js';
import Order from '../modules/orders/order.model.js';
import Coupon from '../modules/coupons/coupon.model.js';
import StockAlert from '../modules/stock-alerts/stockAlert.model.js';
import { notifyIfBackInStock } from '../modules/stock-alerts/stockAlert.service.js';
import Review from '../modules/reviews/review.model.js';
import { displayNameFor } from '../modules/reviews/review.service.js';
import Customer from '../modules/customers/customer.model.js';
import StockMovement from '../modules/inventory/stockMovement.model.js';
import Counter from '../common/models/counter.js';
import StoreSettings, { DEFAULT_SETTINGS } from '../modules/settings/settings.model.js';
import { upsertBookBodySchema } from '../modules/books/book.validators.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Shop features layered on the catalogue and orders: sorting, sale prices,
// related items, coupons, back-in-stock alerts and reviews.

const app = await listenForTests(createApp());
const ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };
let adminToken = '';
const admin = () => ({ Authorization: `Bearer ${adminToken}` });

const shopper = {
  customerName: 'Mehak',
  customerPhone: '+91-9876543210',
  customerEmail: 'reader@test.com',
  addressLine: 'House 12, Lane 3',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
};

const book = (overrides: Record<string, unknown> = {}) => ({
  title: { en: 'A Book' },
  description: { en: 'A book.' },
  author: 'Someone',
  price: 300,
  genre: 'fiction',
  language: 'english',
  ...overrides,
});

const lineFor = (item: BookLean, quantity = 1) => ({
  itemType: 'book' as const,
  itemId: item._id.toString(),
  quantity,
});

const placeOrder = (items: unknown[], extra: Record<string, unknown> = {}, token?: string) => {
  const req = request(app).post('/api/v1/orders');
  if (token) req.set('Authorization', `Bearer ${token}`);
  return req.send({ items, ...shopper, ...extra });
};

const quote = (items: unknown[], couponCode?: string) =>
  request(app).post('/api/v1/orders/quote').send({ items, couponCode });

const createCoupon = (body: Record<string, unknown>) =>
  request(app)
    .post('/api/v1/admin/coupons')
    .set(admin())
    .send({ discountType: 'percent', value: 10, description: 'An offer', ...body });

const registerCustomer = async (name = 'Mehak Shafi', email = 'mehak@test.com') => {
  const response = await signUpConfirmed(app, { email, password: 'reader-pass-1', name });
  return response.body.token as string;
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
  await Promise.all([
    Book.deleteMany({}),
    Product.deleteMany({}),
    Category.deleteMany({}),
    Order.deleteMany({}),
    Coupon.deleteMany({}),
    StockAlert.deleteMany({}),
    Review.deleteMany({}),
    Customer.deleteMany({}),
    StockMovement.deleteMany({}),
    Counter.deleteMany({}),
    StoreSettings.deleteMany({}),
  ]);
});

describe('sorting', () => {
  it('orders books by price and title on request', async () => {
    await Book.create(
      book({ title: { en: 'Beta' }, price: 500 }),
      book({ title: { en: 'Alpha' }, price: 100 }),
      book({ title: { en: 'Gamma' }, price: 300 })
    );
    const titles = async (sort: string) =>
      (await request(app).get('/api/v1/books').query({ sort })).body.books.map(
        (item: { title: string }) => item.title
      );

    expect(await titles('price_asc')).toEqual(['Alpha', 'Gamma', 'Beta']);
    expect(await titles('price_desc')).toEqual(['Beta', 'Gamma', 'Alpha']);
    expect(await titles('title')).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect((await request(app).get('/api/v1/books').query({ sort: 'cheap' })).status).toBe(400);
  });
});

describe('sale prices', () => {
  it('exposes the original price and rejects one that is not higher', async () => {
    await Book.create(book({ price: 250, compareAtPrice: 400 }));
    const response = await request(app).get('/api/v1/books');
    expect(response.body.books[0]).toMatchObject({ price: 250, compareAtPrice: 400 });

    const base = { ...book(), price: '250' };
    expect(upsertBookBodySchema.safeParse({ ...base, compareAtPrice: '400' }).success).toBe(true);
    expect(upsertBookBodySchema.safeParse({ ...base, compareAtPrice: '' }).success).toBe(true);
    expect(upsertBookBodySchema.safeParse({ ...base, compareAtPrice: '250' }).success).toBe(false);
  });
});

describe('related items', () => {
  it('suggests the same author first, then the same genre, never the book itself', async () => {
    const [main] = await Book.create(
      book({ title: { en: 'Main' }, author: 'Rumi', genre: 'poetry' }),
      book({ title: { en: 'Same author' }, author: 'Rumi', genre: 'history' }),
      book({ title: { en: 'Same genre' }, author: 'Hafiz', genre: 'poetry' }),
      book({ title: { en: 'Unrelated' }, author: 'Other', genre: 'science' }),
      book({ title: { en: 'Hidden' }, author: 'Rumi', isAvailable: false })
    );

    const response = await request(app).get(`/api/v1/books/${main._id.toString()}/related`);
    expect(response.status).toBe(200);
    expect(response.body.map((item: { title: string }) => item.title)).toEqual([
      'Same author',
      'Same genre',
    ]);
  });

  it('suggests products from the same category', async () => {
    const [cards, prints] = await Category.create(
      { name: { en: 'Cards' }, slug: 'cards' },
      { name: { en: 'Prints' }, slug: 'prints' }
    );
    const productBase = { description: { en: 'Nice.' }, price: 100 };
    const [main] = await Product.create(
      { ...productBase, name: { en: 'Main' }, category: cards._id },
      { ...productBase, name: { en: 'Sibling' }, category: cards._id },
      { ...productBase, name: { en: 'Elsewhere' }, category: prints._id }
    );
    const response = await request(app).get(`/api/v1/products/${main._id.toString()}/related`);
    expect(response.body.map((item: { name: string }) => item.name)).toEqual(['Sibling']);
  });

  it('lists only products that can be bought with inStock', async () => {
    const cards = await Category.create({ name: { en: 'Cards' }, slug: 'cards' });
    const base = { description: { en: 'Nice.' }, price: 100, category: cards._id };
    await Product.create(
      { ...base, name: { en: 'Tracked' }, stock: 3 },
      { ...base, name: { en: 'Untracked' } },
      { ...base, name: { en: 'Sold Out' }, stock: 0 },
      { ...base, name: { en: 'Switched Off' }, isAvailable: false }
    );

    const response = await request(app)
      .get('/api/v1/products')
      .query({ category: 'cards', inStock: 'true' });
    expect(response.status).toBe(200);
    const names = response.body.products.map((item: { name: string }) => item.name).sort();
    expect(names).toEqual(['Tracked', 'Untracked']);
  });
});

describe('coupons', () => {
  let item: BookLean;
  beforeEach(async () => {
    item = (await Book.create(book({ price: 1000 }))).toObject() as unknown as BookLean;
  });

  it('lets an admin create, list, update and delete codes', async () => {
    const created = await createCoupon({ code: 'eid10', description: 'Eid offer' });
    expect(created.status).toBe(201);
    expect(created.body.code).toBe('EID10');

    expect((await createCoupon({ code: 'EID10' })).status).toBe(409);
    expect((await createCoupon({ code: 'BAD', value: 150 })).status).toBe(400);
    expect((await createCoupon({ code: 'has space' })).status).toBe(400);

    const id = created.body._id as string;
    const updated = await request(app)
      .put(`/api/v1/admin/coupons/${id}`)
      .set(admin())
      .send({ code: 'EID10', description: 'Eid offer', discountType: 'fixed', value: 50 });
    expect(updated.body).toMatchObject({ discountType: 'fixed', value: 50 });

    expect((await request(app).get('/api/v1/admin/coupons').set(admin())).body.items).toHaveLength(
      1
    );
    expect((await request(app).delete(`/api/v1/admin/coupons/${id}`).set(admin())).status).toBe(
      200
    );
    expect((await request(app).get('/api/v1/admin/coupons')).status).toBe(401);
  });

  it('prices a valid code into the quote, capped, case-insensitively', async () => {
    await createCoupon({ code: 'BIG50', value: 50, maxDiscount: 300 });
    const response = await quote([lineFor(item)], 'big50');
    expect(response.body).toMatchObject({
      subtotal: 1000,
      discount: 300,
      coupon: { code: 'BIG50' },
      couponError: null,
    });
  });

  it('explains why a code cannot be used', async () => {
    await createCoupon({ code: 'MIN', minSubtotal: 1500 });
    await createCoupon({
      code: 'OLD',
      startsAt: '2020-01-01T00:00:00Z',
      endsAt: '2020-02-01T00:00:00Z',
    });
    await createCoupon({ code: 'OFF', isActive: false });

    expect((await quote([lineFor(item)], 'MIN')).body).toMatchObject({
      discount: 0,
      couponError: 'Add ₹500 more to use this code',
    });
    expect((await quote([lineFor(item)], 'OLD')).body.couponError).toBe('That code has expired');
    expect((await quote([lineFor(item)], 'OFF')).body.couponError).toBe("That code isn't valid");
    expect((await quote([lineFor(item)], 'NOPE')).body.couponError).toBe("That code isn't valid");
  });

  it('records the discount on the order and counts the use', async () => {
    await createCoupon({ code: 'FLAT100', discountType: 'fixed', value: 100 });
    const response = await placeOrder([lineFor(item)], { couponCode: 'flat100' });
    expect(response.status).toBe(201);

    const order = await Order.findOne().lean();
    expect(order).toMatchObject({ subtotal: 1000, discount: 100, couponCode: 'FLAT100' });
    expect(order!.total).toBe(1000 - 100 + order!.deliveryCharge);
    expect((await Coupon.findOne().lean())!.usedCount).toBe(1);
  });

  it('refuses an order whose code is invalid rather than dropping it', async () => {
    const response = await placeOrder([lineFor(item)], { couponCode: 'NOPE' });
    expect(response.status).toBe(400);
    expect(response.body.details[0]).toMatchObject({ path: 'couponCode' });
    expect(await Order.countDocuments()).toBe(0);
  });

  it('enforces usage limits and one use per customer, and a cancellation gives it back', async () => {
    await createCoupon({ code: 'ONCE', oncePerCustomer: true });
    await createCoupon({ code: 'LIMIT1', usageLimit: 1 });

    expect((await placeOrder([lineFor(item)], { couponCode: 'ONCE' })).status).toBe(201);
    const again = await placeOrder([lineFor(item)], { couponCode: 'ONCE' });
    expect(again.status).toBe(400);
    expect(again.body.details[0].msg).toBe("You've already used this code");

    const first = await placeOrder([lineFor(item)], {
      couponCode: 'LIMIT1',
      customerPhone: '+91-9111111111',
      customerEmail: 'reader@test.com',
    });
    expect(first.status).toBe(201);
    const second = await placeOrder([lineFor(item)], {
      couponCode: 'LIMIT1',
      customerPhone: '+91-9222222222',
      customerEmail: 'reader@test.com',
    });
    expect(second.status).toBe(400);

    const firstOrder = await Order.findOne({ couponCode: 'LIMIT1' }).lean();
    await request(app)
      .patch(`/api/v1/admin/orders/${firstOrder!._id.toString()}/status`)
      .set(admin())
      .send({ status: 'cancelled' });
    expect((await Coupon.findOne({ code: 'LIMIT1' }).lean())!.usedCount).toBe(0);
    expect(
      (
        await placeOrder([lineFor(item)], {
          couponCode: 'LIMIT1',
          customerPhone: '+91-9222222222',
          customerEmail: 'reader@test.com',
        })
      ).status
    ).toBe(201);
  });
});

describe('back-in-stock alerts', () => {
  it('signs up for a sold-out item once, and emails when it is restocked', async () => {
    const soldOut = await Book.create(book({ stock: 0 }));
    const signUp = () =>
      request(app).post('/api/v1/stock-alerts').send({
        itemType: 'book',
        itemId: soldOut._id.toString(),
        email: 'Reader@Test.com',
      });

    expect((await signUp()).status).toBe(200);
    await signUp();
    expect(await StockAlert.countDocuments()).toBe(1);

    // Still sold out: nothing sent.
    expect(await notifyIfBackInStock({ itemType: 'book', itemId: soldOut._id.toString() })).toBe(0);

    await request(app)
      .post(`/api/v1/admin/inventory/book/${soldOut._id.toString()}/adjustments`)
      .set(admin())
      .send({ mode: 'add', quantity: 3 });
    // The restock queues the check without waiting for it; run it directly
    // to know it has finished.
    await notifyIfBackInStock({ itemType: 'book', itemId: soldOut._id.toString() });

    const alert = await StockAlert.findOne().lean();
    expect(alert!.email).toBe('reader@test.com');
    expect(alert!.notifiedAt).toBeInstanceOf(Date);
  });

  it('does not sign up for an item that is already in stock', async () => {
    const inStock = await Book.create(book({ stock: 5 }));
    const response = await request(app).post('/api/v1/stock-alerts').send({
      itemType: 'book',
      itemId: inStock._id.toString(),
      email: 'reader@test.com',
    });
    expect(response.body.message).toMatch(/in stock/);
    expect(await StockAlert.countDocuments()).toBe(0);
  });
});

describe('reviews', () => {
  it('shortens names for display', () => {
    expect(displayNameFor('Mehak Shafi')).toBe('Mehak S.');
    expect(displayNameFor('Mehak')).toBe('Mehak');
    expect(displayNameFor('  ')).toBe('A reader');
  });

  it('lets only customers who received the item review it, and keeps the rating in step', async () => {
    const reviewed = await Book.create(book());
    const ref = { itemType: 'book', itemId: reviewed._id.toString() };
    const token = await registerCustomer();
    const asCustomer = { Authorization: `Bearer ${token}` };

    const before = await request(app)
      .get('/api/v1/customer/reviews/mine')
      .query(ref)
      .set(asCustomer);
    expect(before.body).toEqual({ canReview: false, review: null });
    const tooEarly = await request(app)
      .put('/api/v1/customer/reviews')
      .set(asCustomer)
      .send({ ...ref, rating: 5 });
    expect(tooEarly.status).toBe(403);

    expect((await placeOrder([lineFor(reviewed as unknown as BookLean)], {}, token)).status).toBe(
      201
    );
    await Order.updateMany({}, { $set: { status: 'delivered' } });

    const written = await request(app)
      .put('/api/v1/customer/reviews')
      .set(asCustomer)
      .send({ ...ref, rating: 4, body: 'Lovely binding.' });
    expect(written.status).toBe(200);
    expect(written.body.displayName).toBe('Mehak S.');

    // Editing replaces, not duplicates.
    await request(app)
      .put('/api/v1/customer/reviews')
      .set(asCustomer)
      .send({ ...ref, rating: 2 });
    expect(await Review.countDocuments()).toBe(1);

    const listed = await request(app).get('/api/v1/reviews').query(ref);
    expect(listed.body).toMatchObject({ total: 1, average: 2, distribution: [0, 1, 0, 0, 0] });
    expect(await Book.findById(reviewed._id).lean()).toMatchObject({
      ratingAverage: 2,
      ratingCount: 1,
    });

    // Hidden by an admin: gone from the page and the item's rating.
    const reviewId = listed.body.reviews[0]._id as string;
    const hidden = await request(app)
      .patch(`/api/v1/admin/reviews/${reviewId}`)
      .set(admin())
      .send({ isHidden: true });
    expect(hidden.body.isHidden).toBe(true);
    expect((await request(app).get('/api/v1/reviews').query(ref)).body.total).toBe(0);
    expect((await Book.findById(reviewed._id).lean())!.ratingCount).toBe(0);

    const adminList = await request(app)
      .get('/api/v1/admin/reviews')
      .query({ status: 'hidden' })
      .set(admin());
    expect(adminList.body.reviews).toHaveLength(1);
  });

  it('requires sign-in to write a review', async () => {
    const response = await request(app)
      .put('/api/v1/customer/reviews')
      .send({ itemType: 'book', itemId: '507f1f77bcf86cd799439011', rating: 5 });
    expect(response.status).toBe(401);
  });
});

describe('readable URLs and the sitemap', () => {
  it('gives same-titled books different slugs', async () => {
    const first = await Book.create(book({ title: { en: 'Chinar Leaves' } }));
    const second = await Book.create(book({ title: { en: 'Chinar Leaves' } }));
    const urduOnly = await Book.create(book({ title: { en: 'کیمیا گر' } }));
    expect(first.slug).toBe('chinar-leaves');
    expect(second.slug).toBe('chinar-leaves-2');
    expect(urduOnly.slug).toBe('book');
  });

  it('lists only books that can be bought with inStock', async () => {
    await Book.create(
      book({ title: { en: 'Tracked' }, stock: 3 }),
      book({ title: { en: 'Untracked' } }),
      book({ title: { en: 'Sold Out' }, stock: 0 }),
      book({ title: { en: 'Switched Off' }, isAvailable: false })
    );

    const response = await request(app).get('/api/v1/books').query({ inStock: 'true' });
    expect(response.status).toBe(200);
    const titles = response.body.books.map((entry: { title: string }) => entry.title).sort();
    expect(titles).toEqual(['Tracked', 'Untracked']);
  });

  it('lists available books, products and active categories', async () => {
    await Book.create(
      book({ title: { en: 'Shown' } }),
      book({ title: { en: 'Hidden' }, isAvailable: false })
    );
    const [active] = await Category.create(
      { name: { en: 'Cards' }, slug: 'cards' },
      { name: { en: 'Old' }, slug: 'old', isActive: false }
    );
    await Product.create({
      name: { en: 'Postcard' },
      description: { en: 'Nice.' },
      price: 50,
      category: active._id,
    });

    const response = await request(app).get('/api/v1/seo/sitemap');
    expect(response.status).toBe(200);
    expect(response.body.books.map((entry: { slug: string }) => entry.slug)).toEqual(['shown']);
    expect(response.body.products.map((entry: { slug: string }) => entry.slug)).toEqual([
      'postcard',
    ]);
    expect(response.body.categories.map((entry: { slug: string }) => entry.slug)).toEqual([
      'cards',
    ]);
  });
});

describe('review approval', () => {
  it('holds reviews until approved when the store asks for it', async () => {
    await StoreSettings.create({
      ...DEFAULT_SETTINGS,
      reviews: { requireApproval: true },
    });
    const reviewed = await Book.create(book());
    const ref = { itemType: 'book', itemId: reviewed._id.toString() };
    const token = await registerCustomer();
    const asCustomer = { Authorization: `Bearer ${token}` };
    await placeOrder([lineFor(reviewed as unknown as BookLean)], {}, token);
    await Order.updateMany({}, { $set: { status: 'delivered' } });

    await request(app)
      .put('/api/v1/customer/reviews')
      .set(asCustomer)
      .send({ ...ref, rating: 5, body: 'Lovely.' });

    // Not public yet, but the customer sees it waiting.
    expect((await request(app).get('/api/v1/reviews').query(ref)).body.total).toBe(0);
    const mine = await request(app).get('/api/v1/customer/reviews/mine').query(ref).set(asCustomer);
    expect(mine.body.review).toMatchObject({ isApproved: false });
    expect((await Book.findById(reviewed._id).lean())!.ratingCount).toBe(0);

    const pending = await request(app)
      .get('/api/v1/admin/reviews')
      .query({ status: 'pending' })
      .set(admin());
    expect(pending.body.reviews).toHaveLength(1);

    const approved = await request(app)
      .patch(`/api/v1/admin/reviews/${pending.body.reviews[0]._id as string}`)
      .set(admin())
      .send({ isApproved: true });
    expect(approved.body.isApproved).toBe(true);
    expect((await request(app).get('/api/v1/reviews').query(ref)).body.total).toBe(1);
    expect((await Book.findById(reviewed._id).lean())!.ratingCount).toBe(1);

    // An edit goes back for approval.
    await request(app)
      .put('/api/v1/customer/reviews')
      .set(asCustomer)
      .send({ ...ref, rating: 1 });
    expect((await request(app).get('/api/v1/reviews').query(ref)).body.total).toBe(0);
  });
});

describe('item lookup (recently viewed)', () => {
  it('returns current details in the order asked, skipping ones that are gone', async () => {
    const [first, second] = await Book.create(
      book({ title: { en: 'First' }, price: 100 }),
      book({ title: { en: 'Second' }, price: 200 })
    );
    const cards = await Category.create({ name: { en: 'Cards' }, slug: 'cards' });
    const product = await Product.create({
      name: { en: 'Postcard' },
      description: { en: 'Nice.' },
      price: 50,
      category: cards._id,
    });
    await Book.updateOne({ _id: second._id }, { $set: { price: 250 } });
    const gone = '507f1f77bcf86cd799439011';

    const response = await request(app)
      .get('/api/v1/catalog/items')
      .query({
        items: `book:${second._id.toString()},product:${product._id.toString()},book:${gone},book:${first._id.toString()}`,
      });
    expect(response.status).toBe(200);
    expect(
      response.body.map((entry: { itemType: string; item: { price: number } }) => [
        entry.itemType,
        entry.item.price,
      ])
    ).toEqual([
      ['book', 250],
      ['product', 50],
      ['book', 100],
    ]);

    expect(
      (await request(app).get('/api/v1/catalog/items').query({ items: 'nope:1' })).status
    ).toBe(400);
  });
});
