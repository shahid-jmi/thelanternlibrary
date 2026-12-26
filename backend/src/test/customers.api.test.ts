import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book, { type BookLean } from '../modules/books/book.model.js';
import Customer from '../modules/customers/customer.model.js';
import Order from '../modules/orders/order.model.js';
import Review from '../modules/reviews/review.model.js';
import StockAlert from '../modules/stock-alerts/stockAlert.model.js';
import NewsletterSubscriber from '../modules/newsletter/newsletter.model.js';
import { hashOneTimeToken } from '../modules/customers/customer.tokens.js';
import { startTestDatabase, stopTestDatabase } from './db.js';
import { drainBackgroundTasks } from '../common/utils/backgroundTasks.js';
import OneTimeCode from '../common/oneTimeCodes/oneTimeCode.model.js';

// The confirmation codes emailed, by address.
const codes = vi.hoisted(() => new Map<string, string>());
vi.mock('../modules/customers/customer.emails.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sendVerificationCodeEmail: vi.fn(async (to: string, code: string) => {
    codes.set(to, code);
  }),
}));

const app = await listenForTests(createApp());

const ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };
const SUPER = { email: 'owner@test.com', password: 'owner-secret-1' };
let adminToken = '';
let superToken = '';
let book: BookLean;

// Just the sign-up form: no session until the emailed code is typed in.
const signUp = (email = 'mehak@test.com', password = 'reader-pass-1', name = 'Mehak') =>
  request(app).post('/api/v1/customer/register').send({ email, password, name });

const codeFor = async (email: string) => {
  await drainBackgroundTasks();
  return codes.get(email.toLowerCase());
};
const verifyCode = (email: string, code: string | undefined) =>
  request(app).post('/api/v1/customer/verify-code').send({ email, code });

// Signs up and types in the code: a confirmed, signed-in customer.
const register = async (email = 'mehak@test.com', password = 'reader-pass-1') => {
  const signedUp = await signUp(email, password);
  if (signedUp.status !== 201) return signedUp;
  return verifyCode(email, await codeFor(email));
};

const address = {
  name: 'Mehak',
  phone: '9876543210',
  addressLine: 'House 12, Lane 3',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
};

const placeOrder = (token?: string, email?: string) => {
  const req = request(app).post('/api/v1/orders');
  if (token) req.set('Authorization', `Bearer ${token}`);
  return req.send({
    items: [{ itemType: 'book', itemId: book._id.toString(), quantity: 1 }],
    customerName: 'Mehak',
    customerPhone: '9876543210',
    customerEmail: email ?? 'guest@test.com',
    addressLine: address.addressLine,
    locality: address.locality,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
  });
};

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
  codes.clear();
  await Promise.all([
    Customer.deleteMany({}),
    Order.deleteMany({}),
    Book.deleteMany({}),
    OneTimeCode.deleteMany({}),
  ]);
  book = (
    await Book.create({
      title: { en: 'The Alchemist' },
      description: { en: 'A story.' },
      author: 'Paulo Coelho',
      price: 400,
      genre: 'fiction',
      language: 'english',
      coverImage: { url: 'https://covers.test.example.com/x.webp', key: null },
    })
  ).toObject() as unknown as BookLean;
});

describe('sign up and sign in', () => {
  it('signs up without signing in, and emails a code instead', async () => {
    const response = await signUp();
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ status: 'verify_email', email: 'mehak@test.com' });
    expect(await codeFor('mehak@test.com')).toMatch(/^\d{6}$/);
    const stored = await Customer.findOne({}).lean();
    expect(stored?.passwordHash).not.toBe('reader-pass-1');
    expect(stored?.emailVerifiedAt).toBeNull();
  });

  it('confirms the email with the code, signs in, and links earlier guest orders', async () => {
    await placeOrder(undefined, 'mehak@test.com');
    await placeOrder(undefined, 'someone-else@test.com');
    await signUp();
    const code = (await codeFor('mehak@test.com'))!;

    const wrong = await verifyCode('mehak@test.com', code === '000000' ? '111111' : '000000');
    expect(wrong.status).toBe(400);
    expect(wrong.body.message).toContain("That code isn't right");

    // Typed with a space, as people do.
    const right = await verifyCode('mehak@test.com', `${code.slice(0, 3)} ${code.slice(3)}`);
    expect(right.status).toBe(200);
    expect(right.body.token).toBeTruthy();
    expect(right.body.customer).toMatchObject({ email: 'mehak@test.com', emailVerified: true });
    const customer = await Customer.findOne({}).lean();
    expect(await Order.countDocuments({ customer: customer!._id })).toBe(1);

    // A code works once.
    expect((await verifyCode('mehak@test.com', code)).status).toBe(400);
  });

  it('uses a code up after five wrong tries', async () => {
    await signUp();
    const code = (await codeFor('mehak@test.com'))!;
    const wrongCode = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await verifyCode('mehak@test.com', wrongCode);
    const late = await verifyCode('mehak@test.com', code);
    expect(late.status).toBe(400);
    expect(late.body.message).toContain('Too many tries');
  });

  it('rejects a duplicate of a confirmed email', async () => {
    await register();
    const response = await signUp('MEHAK@test.com');
    expect(response.status).toBe(409);
  });

  it('lets the real owner take over a sign-up that never confirmed the email', async () => {
    await signUp('mehak@test.com', 'squatter-pass-1', 'Someone Else');
    await Customer.updateOne({}, { $set: { facebookId: 'fb-squatter' } });
    codes.clear();
    // A minute later (codes go out at most once a minute).
    await OneTimeCode.updateMany({}, { $set: { lastSentAt: new Date(Date.now() - 61_000) } });

    const again = await signUp('mehak@test.com', 'reader-pass-1', 'Mehak');
    expect(again.status).toBe(201);
    const confirmed = await verifyCode('mehak@test.com', await codeFor('mehak@test.com'));
    expect(confirmed.body.customer).toMatchObject({ name: 'Mehak', facebookLinked: false });
    expect(await Customer.countDocuments()).toBe(1);

    const oldPassword = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@test.com', password: 'squatter-pass-1' });
    expect(oldPassword.status).toBe(401);
  });

  it('asks for a code when an account that never confirmed signs in', async () => {
    await signUp();
    const response = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@test.com', password: 'reader-pass-1' });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'verify_email', email: 'mehak@test.com' });
    // The wrong password still gets nowhere, and says nothing of the code.
    const wrong = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@test.com', password: 'nope-nope-1' });
    expect(wrong.status).toBe(401);
  });

  it('sends a new code at most once a minute, and answers the same for anyone', async () => {
    await signUp();
    const first = await codeFor('mehak@test.com');
    const tooSoon = await request(app)
      .post('/api/v1/customer/resend-code')
      .send({ email: 'mehak@test.com' });
    expect(tooSoon.status).toBe(200);
    expect(await codeFor('mehak@test.com')).toBe(first);

    await OneTimeCode.updateMany({}, { $set: { lastSentAt: new Date(Date.now() - 61_000) } });
    await request(app).post('/api/v1/customer/resend-code').send({ email: 'mehak@test.com' });
    const second = await codeFor('mehak@test.com');
    expect(second).not.toBe(first);
    // Only the newest code works.
    expect((await verifyCode('mehak@test.com', first)).status).toBe(400);
    expect((await verifyCode('mehak@test.com', second)).status).toBe(200);

    const nobody = await request(app)
      .post('/api/v1/customer/resend-code')
      .send({ email: 'nobody@test.com' });
    expect(nobody.status).toBe(200);
  });

  it('signs out sessions of an account whose email is not confirmed', async () => {
    const { body } = await register();
    await Customer.updateOne({}, { $set: { emailVerifiedAt: null } });
    const me = await request(app)
      .get('/api/v1/customer/me')
      .set('Authorization', `Bearer ${body.token}`);
    expect(me.status).toBe(401);
  });

  it('signs in with the right password only', async () => {
    await register();
    const wrong = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@test.com', password: 'nope-nope-1' });
    expect(wrong.status).toBe(401);

    const right = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@test.com', password: 'reader-pass-1' });
    expect(right.status).toBe(200);

    const me = await request(app)
      .get('/api/v1/customer/me')
      .set('Authorization', `Bearer ${right.body.token}`);
    expect(me.body.name).toBe('Mehak');
  });

  it('keeps customer and admin tokens apart', async () => {
    const { body } = await register();
    const asAdmin = await request(app)
      .get('/api/v1/admin/orders')
      .set('Authorization', `Bearer ${body.token}`);
    expect(asAdmin.status).toBe(401);

    const asCustomer = await request(app)
      .get('/api/v1/customer/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(asCustomer.status).toBe(401);
  });

  it('signs out other devices when the password changes', async () => {
    const { body } = await register();
    const changed = await request(app)
      .post('/api/v1/customer/change-password')
      .set('Authorization', `Bearer ${body.token}`)
      .send({ currentPassword: 'reader-pass-1', newPassword: 'reader-pass-2' });
    expect(changed.status).toBe(200);

    const old = await request(app)
      .get('/api/v1/customer/me')
      .set('Authorization', `Bearer ${body.token}`);
    expect(old.status).toBe(401);
    const fresh = await request(app)
      .get('/api/v1/customer/me')
      .set('Authorization', `Bearer ${changed.body.token}`);
    expect(fresh.status).toBe(200);
  });
});

describe('email verification and password reset', () => {
  it('still honours a confirmation link sent before codes, and links guest orders', async () => {
    await placeOrder(undefined, 'mehak@test.com');
    await placeOrder(undefined, 'someone-else@test.com');
    await signUp();
    await Customer.updateOne(
      {},
      {
        emailVerificationTokenHash: hashOneTimeToken('verify-me'),
        emailVerificationExpiresAt: new Date(Date.now() + 60_000),
      }
    );

    const response = await request(app)
      .post('/api/v1/customer/verify-email')
      .send({ token: 'verify-me' });
    expect(response.status).toBe(200);
    expect(response.body.emailVerified).toBe(true);

    const customer = await Customer.findOne({}).lean();
    expect(await Order.countDocuments({ customer: customer!._id })).toBe(1);

    const again = await request(app)
      .post('/api/v1/customer/verify-email')
      .send({ token: 'verify-me' });
    expect(again.status).toBe(401);
  });

  it('answers forgot-password the same for unknown emails', async () => {
    const response = await request(app)
      .post('/api/v1/customer/forgot-password')
      .send({ email: 'nobody@test.com' });
    expect(response.status).toBe(200);
  });

  it('resets the password with a valid link and ends old sessions', async () => {
    const { body } = await register();
    await Customer.updateOne(
      {},
      {
        passwordResetTokenHash: hashOneTimeToken('reset-me'),
        passwordResetExpiresAt: new Date(Date.now() + 60_000),
      }
    );
    const reset = await request(app)
      .post('/api/v1/customer/reset-password')
      .send({ token: 'reset-me', newPassword: 'brand-new-pass' });
    expect(reset.status).toBe(200);

    const old = await request(app)
      .get('/api/v1/customer/me')
      .set('Authorization', `Bearer ${body.token}`);
    expect(old.status).toBe(401);

    const login = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@test.com', password: 'brand-new-pass' });
    expect(login.status).toBe(200);
  });

  it('counts a reset as confirming the email, and drops a Facebook link it never proved', async () => {
    await signUp();
    await Customer.updateOne(
      {},
      {
        facebookId: 'fb-squatter',
        passwordResetTokenHash: hashOneTimeToken('reset-me'),
        passwordResetExpiresAt: new Date(Date.now() + 60_000),
      }
    );
    await request(app)
      .post('/api/v1/customer/reset-password')
      .send({ token: 'reset-me', newPassword: 'brand-new-pass' });
    const stored = await Customer.findOne({}).lean();
    expect(stored?.emailVerifiedAt).toBeTruthy();
    expect(stored?.facebookId).toBeNull();

    const login = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@test.com', password: 'brand-new-pass' });
    expect(login.body.token).toBeTruthy();
  });
});

describe('addresses', () => {
  it('makes the first address the default and moves the default when asked', async () => {
    const { body } = await register();
    const auth = { Authorization: `Bearer ${body.token}` };

    const first = await request(app).post('/api/v1/customer/addresses').set(auth).send(address);
    expect(first.status).toBe(201);
    expect(first.body.addresses[0].isDefault).toBe(true);

    const second = await request(app)
      .post('/api/v1/customer/addresses')
      .set(auth)
      .send({ ...address, label: 'Office', city: 'Delhi', state: 'Delhi', isDefault: true });
    expect(second.body.addresses.map((a: { isDefault: boolean }) => a.isDefault)).toEqual([
      false,
      true,
    ]);

    const officeId = second.body.addresses[1]._id as string;
    const removed = await request(app).delete(`/api/v1/customer/addresses/${officeId}`).set(auth);
    expect(removed.body.addresses).toHaveLength(1);
    expect(removed.body.addresses[0].isDefault).toBe(true);
  });

  it('validates addresses', async () => {
    const { body } = await register();
    const response = await request(app)
      .post('/api/v1/customer/addresses')
      .set('Authorization', `Bearer ${body.token}`)
      .send({ ...address, pincode: '12' });
    expect(response.status).toBe(400);
  });

  it('saves an address abroad, with a free-text region and postal code', async () => {
    const { body } = await register();
    const response = await request(app)
      .post('/api/v1/customer/addresses')
      .set('Authorization', `Bearer ${body.token}`)
      .send({
        ...address,
        // An Indian number for a London address: the country code says whose.
        phone: '+91 98765 43210',
        country: 'GB',
        city: 'London',
        state: '',
        pincode: 'SW1A 1AA',
      });
    expect(response.status).toBe(201);
    expect(response.body.addresses[0]).toMatchObject({
      country: 'GB',
      state: '',
      pincode: 'SW1A 1AA',
    });
  });
});

describe('my orders', () => {
  it('links orders placed while signed in and keeps them private', async () => {
    const mehak = (await register()).body;
    const other = (await register('other@test.com')).body;
    const placed = await placeOrder(mehak.token);
    await placeOrder();

    const mine = await request(app)
      .get('/api/v1/customer/orders')
      .set('Authorization', `Bearer ${mehak.token}`);
    expect(mine.body.total).toBe(1);
    expect(mine.body.orders[0].orderNumber).toBe(placed.body.orderNumber);
    expect(mine.body.orders[0]).not.toHaveProperty('internalNotes');

    const notTheirs = await request(app)
      .get(`/api/v1/customer/orders/${placed.body._id}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(notTheirs.status).toBe(404);

    const receipt = await request(app)
      .get(`/api/v1/customer/orders/${placed.body._id}/receipt`)
      .set('Authorization', `Bearer ${mehak.token}`);
    expect(receipt.status).toBe(400);
  });

  it('ignores an invalid token when placing an order (guest checkout)', async () => {
    const response = await placeOrder('not-a-real-token');
    expect(response.status).toBe(201);
    expect((await Order.findOne({}).lean())?.customer).toBeNull();
  });
});

describe('admin customers', () => {
  it('lists customers with order stats', async () => {
    const { body } = await register();
    const order = await placeOrder(body.token);
    await request(app)
      .patch(`/api/v1/admin/orders/${order.body._id}/payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ paymentStatus: 'paid', method: 'upi' });

    const list = await request(app)
      .get('/api/v1/admin/customers?search=mehak')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(list.body.total).toBe(1);
    expect(list.body.customers[0]).toMatchObject({ orderCount: 1, totalSpent: order.body.total });

    const detail = await request(app)
      .get(`/api/v1/admin/customers/${body.customer._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detail.body.orders).toHaveLength(1);
  });
});

describe('deleting a customer account', () => {
  const setUp = async () => {
    const { body } = await register();
    const order = await placeOrder(body.token);
    const customer = body.customer._id as string;
    await Review.create({
      itemType: 'book',
      item: book._id,
      customer,
      displayName: 'Mehak',
      rating: 5,
    });
    await Book.updateOne({ _id: book._id }, { $set: { ratingAverage: 5, ratingCount: 1 } });
    await StockAlert.create({ itemType: 'book', item: book._id, email: 'mehak@test.com' });
    await NewsletterSubscriber.create({
      email: 'mehak@test.com',
      source: 'account',
      customer,
      unsubscribeToken: 'unsubscribe-mehak',
      subscribedAt: new Date(),
    });
    return { token: body.token as string, customer, orderId: order.body._id as string };
  };
  const remove = (id: string, token = superToken, query = '') =>
    request(app)
      .delete(`/api/v1/admin/customers/${id}${query}`)
      .set('Authorization', `Bearer ${token}`);

  beforeEach(async () => {
    await Promise.all([
      Review.deleteMany({}),
      StockAlert.deleteMany({}),
      NewsletterSubscriber.deleteMany({}),
    ]);
  });

  it('is for super admins only, and waits for open orders', async () => {
    const { customer, orderId } = await setUp();
    expect((await remove(customer, adminToken)).status).toBe(403);

    const open = await remove(customer);
    expect(open.status).toBe(409);
    expect(open.body.message).toContain('in progress');
    expect(await Customer.exists({ _id: customer })).toBeTruthy();

    await Order.updateOne({ _id: orderId }, { $set: { status: 'delivered' } });
    expect((await remove(customer)).status).toBe(200);
  });

  it('removes the account and sign-ups, keeps orders and reviews', async () => {
    const { token, customer, orderId } = await setUp();
    await Order.updateOne({ _id: orderId }, { $set: { status: 'delivered' } });

    const response = await remove(customer);
    expect(response.body).toEqual({
      ordersKept: 1,
      reviewsDeleted: 0,
      reviewsKept: 1,
      emailed: false,
    });
    expect(await Customer.exists({ _id: customer })).toBeNull();
    expect(await StockAlert.countDocuments()).toBe(0);
    expect(await NewsletterSubscriber.countDocuments()).toBe(0);
    expect(await Review.countDocuments()).toBe(1);

    const order = await Order.findById(orderId).lean();
    expect(order?.customer).toBeNull();
    expect(order?.customerName).toBe('Mehak');

    const signedIn = await request(app)
      .get('/api/v1/customer/me')
      .set('Authorization', `Bearer ${token}`);
    expect(signedIn.status).toBe(401);
  });

  it('removes reviews too when asked, and updates the rating', async () => {
    const { customer, orderId } = await setUp();
    await Order.updateOne({ _id: orderId }, { $set: { status: 'cancelled' } });

    const response = await remove(customer, superToken, '?deleteReviews=true');
    expect(response.body).toMatchObject({ reviewsDeleted: 1, reviewsKept: 0 });
    expect(await Review.countDocuments()).toBe(0);
    expect((await Book.findById(book._id).lean())?.ratingCount).toBe(0);
  });

  describe('by the customer themselves', () => {
    const deleteMine = (token: string, body: object) =>
      request(app)
        .post('/api/v1/customer/delete-account')
        .set('Authorization', `Bearer ${token}`)
        .send(body);

    it('needs the password again, and waits for open orders', async () => {
      const { token, customer, orderId } = await setUp();
      const wrong = await deleteMine(token, { password: 'not-my-password' });
      expect(wrong.status).toBe(400);
      expect(wrong.body.message).toBe('Password is incorrect');

      const open = await deleteMine(token, { password: 'reader-pass-1' });
      expect(open.status).toBe(409);
      expect(open.body.message).toContain('You have orders still in progress');
      expect(await Customer.exists({ _id: customer })).toBeTruthy();

      await Order.updateOne({ _id: orderId }, { $set: { status: 'delivered' } });
      const done = await deleteMine(token, { password: 'reader-pass-1' });
      expect(done.status).toBe(200);
      // Reviews go too unless the customer chose to keep them.
      expect(done.body).toMatchObject({ ordersKept: 1, reviewsDeleted: 1, reviewsKept: 0 });
      expect(await Customer.exists({ _id: customer })).toBeNull();
      expect(await NewsletterSubscriber.countDocuments()).toBe(0);
      expect((await Order.findById(orderId).lean())?.customerName).toBe('Mehak');

      const signedIn = await request(app)
        .get('/api/v1/customer/me')
        .set('Authorization', `Bearer ${token}`);
      expect(signedIn.status).toBe(401);
    });

    it('can keep the reviews', async () => {
      const { token, orderId } = await setUp();
      await Order.updateOne({ _id: orderId }, { $set: { status: 'delivered' } });
      const done = await deleteMine(token, { password: 'reader-pass-1', deleteReviews: false });
      expect(done.body).toMatchObject({ reviewsDeleted: 0, reviewsKept: 1 });
      expect(await Review.countDocuments()).toBe(1);
    });

    it('asks a passwordless account to type its email instead', async () => {
      const { token, customer, orderId } = await setUp();
      await Order.updateOne({ _id: orderId }, { $set: { status: 'delivered' } });
      // As if it had only ever signed in with Google.
      await Customer.updateOne({ _id: customer }, { $set: { passwordHash: null } });

      const wrong = await deleteMine(token, { confirmEmail: 'someone@test.com' });
      expect(wrong.status).toBe(400);
      const done = await deleteMine(token, { confirmEmail: ' Mehak@Test.com ' });
      expect(done.status).toBe(200);
      expect(await Customer.exists({ _id: customer })).toBeNull();
    });

    it('needs a signed-in customer', async () => {
      const response = await request(app)
        .post('/api/v1/customer/delete-account')
        .send({ password: 'reader-pass-1' });
      expect(response.status).toBe(401);
    });
  });
});

describe('saved cart', () => {
  const cartOf = (token: string) =>
    request(app).get('/api/v1/customer/cart').set('Authorization', `Bearer ${token}`);
  const saveCart = (token: string, items: unknown) =>
    request(app)
      .put('/api/v1/customer/cart')
      .set('Authorization', `Bearer ${token}`)
      .send({ items });

  it('needs a signed-in customer', async () => {
    expect((await request(app).get('/api/v1/customer/cart')).status).toBe(401);
  });

  it('starts empty, saves lines, and returns them with display details', async () => {
    const { body } = await register();
    expect((await cartOf(body.token)).body).toEqual({ items: [] });

    const saved = await saveCart(body.token, [
      { itemType: 'book', itemId: book._id.toString(), quantity: 2 },
    ]);
    expect(saved.status).toBe(200);

    // A second "browser" with a fresh sign-in sees the same cart.
    const again = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@test.com', password: 'reader-pass-1' });
    const cart = await cartOf(again.body.token);
    expect(cart.body.items).toEqual([
      {
        itemType: 'book',
        itemId: book._id.toString(),
        quantity: 2,
        title: 'The Alchemist',
        subtitle: 'Paulo Coelho',
        price: 400,
        coverImageUrl: 'https://covers.test.example.com/x.webp',
      },
    ]);
  });

  it('folds duplicate lines into the larger quantity and drops unknown items', async () => {
    const { body } = await register();
    const id = book._id.toString();
    const saved = await saveCart(body.token, [
      { itemType: 'book', itemId: id, quantity: 2 },
      { itemType: 'book', itemId: id, quantity: 5 },
      { itemType: 'product', itemId: '507f1f77bcf86cd799439011', quantity: 1 },
    ]);
    expect(saved.status).toBe(200);
    expect(saved.body.items).toHaveLength(1);
    expect(saved.body.items[0].quantity).toBe(5);
  });

  it('keeps each personalized line apart, with its message', async () => {
    const { body } = await register();
    const id = book._id.toString();
    const saved = await saveCart(body.token, [
      { itemType: 'book', itemId: id, quantity: 1, lineId: 'a', personalization: 'Eid Mubarak' },
      { itemType: 'book', itemId: id, quantity: 3, lineId: 'b', personalization: 'Get well soon' },
    ]);
    expect(saved.status).toBe(200);
    expect(saved.body.items).toHaveLength(2);
    expect(saved.body.items[1]).toMatchObject({
      lineId: 'b',
      quantity: 1,
      personalization: 'Get well soon',
    });
  });

  it('leaves out an item deleted after it was saved', async () => {
    const { body } = await register();
    await saveCart(body.token, [{ itemType: 'book', itemId: book._id.toString(), quantity: 1 }]);
    await Book.deleteMany({});
    expect((await cartOf(body.token)).body.items).toEqual([]);
  });

  it('rejects bad quantities and too many lines', async () => {
    const { body } = await register();
    const id = book._id.toString();
    expect(
      (await saveCart(body.token, [{ itemType: 'book', itemId: id, quantity: 0 }])).status
    ).toBe(400);
    expect(
      (await saveCart(body.token, [{ itemType: 'book', itemId: id, quantity: 21 }])).status
    ).toBe(400);
    const tooMany = Array.from({ length: 21 }, (_, i) => ({
      itemType: 'book',
      itemId: `507f1f77bcf86cd7994390${String(i).padStart(2, '0')}`,
      quantity: 1,
    }));
    expect((await saveCart(body.token, tooMany)).status).toBe(400);
  });

  it('is emptied when the customer places an order', async () => {
    const { body } = await register();
    await saveCart(body.token, [{ itemType: 'book', itemId: book._id.toString(), quantity: 1 }]);
    expect((await placeOrder(body.token)).status).toBe(201);
    expect((await cartOf(body.token)).body.items).toEqual([]);
  });
});

describe('wishlist', () => {
  const wishlistOf = (token: string) =>
    request(app).get('/api/v1/customer/wishlist').set('Authorization', `Bearer ${token}`);
  const saveWishlist = (token: string, items: unknown) =>
    request(app)
      .put('/api/v1/customer/wishlist')
      .set('Authorization', `Bearer ${token}`)
      .send({ items });

  it('needs a signed-in customer', async () => {
    expect((await request(app).get('/api/v1/customer/wishlist')).status).toBe(401);
    expect((await request(app).put('/api/v1/customer/wishlist').send({ items: [] })).status).toBe(
      401
    );
  });

  it('starts empty, saves items, and returns them with display details', async () => {
    const { body } = await register();
    expect((await wishlistOf(body.token)).body).toEqual({ items: [] });

    const saved = await saveWishlist(body.token, [
      { itemType: 'book', itemId: book._id.toString() },
    ]);
    expect(saved.status).toBe(200);

    const again = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@test.com', password: 'reader-pass-1' });
    const list = await wishlistOf(again.body.token);
    expect(list.body.items).toEqual([
      {
        itemType: 'book',
        itemId: book._id.toString(),
        title: 'The Alchemist',
        subtitle: 'Paulo Coelho',
        price: 400,
        coverImageUrl: 'https://covers.test.example.com/x.webp',
        isAvailable: true,
        stockStatus: expect.any(String),
        needsPersonalization: false,
        addedAt: expect.any(String),
      },
    ]);
  });

  it('keeps the original added date when the list is saved again', async () => {
    const { body } = await register();
    const entry = { itemType: 'book', itemId: book._id.toString() };
    const first = await saveWishlist(body.token, [entry]);
    const second = await saveWishlist(body.token, [entry]);
    expect(second.body.items[0].addedAt).toBe(first.body.items[0].addedAt);
  });

  it('drops duplicates and unknown items', async () => {
    const { body } = await register();
    const id = book._id.toString();
    const saved = await saveWishlist(body.token, [
      { itemType: 'book', itemId: id },
      { itemType: 'book', itemId: id },
      { itemType: 'product', itemId: '507f1f77bcf86cd799439011' },
    ]);
    expect(saved.status).toBe(200);
    expect(saved.body.items).toHaveLength(1);
  });

  it('leaves out an item deleted after it was saved', async () => {
    const { body } = await register();
    await saveWishlist(body.token, [{ itemType: 'book', itemId: book._id.toString() }]);
    await Book.deleteMany({});
    expect((await wishlistOf(body.token)).body.items).toEqual([]);
  });

  it('rejects bad items and too many items', async () => {
    const { body } = await register();
    expect((await saveWishlist(body.token, [{ itemType: 'pen', itemId: 'x' }])).status).toBe(400);
    const tooMany = Array.from({ length: 101 }, (_, i) => ({
      itemType: 'book',
      itemId: `507f1f77bcf86cd799439${String(i).padStart(3, '0')}`,
    }));
    expect((await saveWishlist(body.token, tooMany)).status).toBe(400);
  });

  it('is not emptied when the customer places an order', async () => {
    const { body } = await register();
    await saveWishlist(body.token, [{ itemType: 'book', itemId: book._id.toString() }]);
    expect((await placeOrder(body.token)).status).toBe(201);
    expect((await wishlistOf(body.token)).body.items).toHaveLength(1);
  });
});
