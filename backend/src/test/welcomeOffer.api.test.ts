import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import { signUpConfirmed } from './customerSession.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book, { type BookLean } from '../modules/books/book.model.js';
import Order from '../modules/orders/order.model.js';
import Coupon from '../modules/coupons/coupon.model.js';
import Customer from '../modules/customers/customer.model.js';
import Counter from '../common/models/counter.js';
import StoreSettings from '../modules/settings/settings.model.js';
import { FIRST_ORDER_ONLY, SIGN_IN_FOR_CODE } from '../modules/coupons/coupon.service.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());
const ADMIN = { email: 'welcome-admin@test.com', password: 'admin-secret-1' };
let adminToken = '';
const admin = () => ({ Authorization: `Bearer ${adminToken}` });

const shopper = {
  customerName: 'Mehak',
  customerPhone: '+91-9876543210',
  customerEmail: 'mehak@test.com',
  addressLine: 'House 12, Lane 3',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
};

let item: BookLean;
const lines = () => [{ itemType: 'book' as const, itemId: item._id.toString(), quantity: 1 }];
const bearer = (token?: string) => (token ? { Authorization: `Bearer ${token}` } : {});

const placeOrder = (extra: Record<string, unknown> = {}, token?: string) =>
  request(app)
    .post('/api/v1/orders')
    .set(bearer(token))
    .send({ items: lines(), ...shopper, ...extra });

const quote = (couponCode: string, token?: string) =>
  request(app).post('/api/v1/orders/quote').set(bearer(token)).send({ items: lines(), couponCode });

const createCoupon = (body: Record<string, unknown>) =>
  request(app)
    .post('/api/v1/admin/coupons')
    .set(admin())
    .send({ discountType: 'percent', value: 10, description: 'An offer', ...body });

const signUp = async (email = 'mehak@test.com') =>
  (await signUpConfirmed(app, { email, password: 'reader-pass-1', name: 'Mehak Shafi' })).body
    .token as string;

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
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
    Order.deleteMany({}),
    Coupon.deleteMany({}),
    Customer.deleteMany({}),
    Counter.deleteMany({}),
    StoreSettings.deleteMany({}),
  ]);
  item = (
    await Book.create({
      title: { en: 'A Book' },
      description: { en: 'A book.' },
      author: 'Someone',
      price: 1000,
      genre: 'fiction',
      language: 'english',
    })
  ).toObject() as unknown as BookLean;
});

describe('codes for signed-in customers only', () => {
  it('asks a guest to sign in, and works once they have', async () => {
    await createCoupon({ code: 'MEMBERS', signedInOnly: true });

    expect((await quote('MEMBERS')).body).toMatchObject({
      discount: 0,
      couponError: SIGN_IN_FOR_CODE,
    });
    const asGuest = await placeOrder({ couponCode: 'MEMBERS' });
    expect(asGuest.status).toBe(400);
    expect(asGuest.body.details[0]).toEqual({ path: 'couponCode', msg: SIGN_IN_FOR_CODE });

    const token = await signUp();
    expect((await quote('MEMBERS', token)).body).toMatchObject({
      discount: 100,
      couponError: null,
    });
    expect((await placeOrder({ couponCode: 'MEMBERS' }, token)).status).toBe(201);
  });
});

describe('codes for first orders only', () => {
  it('counts an earlier guest order with the same phone or email', async () => {
    await createCoupon({ code: 'FIRST', firstOrderOnly: true });
    // A guest order with the account's email, before the account existed.
    expect((await placeOrder({ customerPhone: '+91-9000000001' })).status).toBe(201);

    const token = await signUp('mehak@test.com');
    expect((await quote('FIRST', token)).body.couponError).toBe(FIRST_ORDER_ONLY);

    // A guest with a new email but the same phone as an earlier order.
    const samePhone = await placeOrder({
      couponCode: 'FIRST',
      customerPhone: '+91-9000000001',
      customerEmail: 'someone-else@test.com',
    });
    expect(samePhone.status).toBe(400);
    expect(samePhone.body.details[0].msg).toBe(FIRST_ORDER_ONLY);

    // Someone genuinely new gets it.
    const newcomer = await placeOrder({
      couponCode: 'FIRST',
      customerPhone: '+91-9000000002',
      customerEmail: 'new@test.com',
    });
    expect(newcomer.status).toBe(201);
    expect(newcomer.body.discount).toBe(100);
  });

  it("doesn't count orders that never went through", async () => {
    await createCoupon({ code: 'FIRST', firstOrderOnly: true });
    expect((await placeOrder()).status).toBe(201);
    await Order.updateMany({}, { status: 'cancelled' });
    expect((await placeOrder()).status).toBe(201);
    await Order.updateMany({}, { status: 'awaiting_payment' });

    const response = await placeOrder({ couponCode: 'FIRST' });
    expect(response.status).toBe(201);
    expect(response.body.discount).toBe(100);
  });
});

describe('the offer shown in the popup', () => {
  const publicOffer = async () => (await request(app).get('/api/v1/settings')).body.welcomeOffer;

  it('needs a description, its headline', async () => {
    const response = await request(app)
      .post('/api/v1/admin/coupons')
      .set(admin())
      .send({ code: 'NODESC', discountType: 'percent', value: 10 });
    expect(response.status).toBe(400);
    expect(response.body.details[0]).toMatchObject({ path: 'description' });
  });

  it('is the newest usable coupon switched to show, never a private one', async () => {
    expect(await publicOffer()).toBeNull();

    // Private codes stay private.
    await createCoupon({ code: 'STAFF20', value: 20 });
    expect(await publicOffer()).toBeNull();

    await createCoupon({
      code: 'FIRSTLIGHT',
      description: 'First Light: our welcome to new readers',
      showInPopup: true,
      firstOrderOnly: true,
      signedInOnly: true,
      maxDiscount: 300,
    });
    expect(await publicOffer()).toMatchObject({
      description: 'First Light: our welcome to new readers',
      discountType: 'percent',
      value: 10,
      maxDiscount: 300,
      firstOrderOnly: true,
      signedInOnly: true,
      // Given out once signed in, not to everyone.
      code: null,
    });

    // A newer one takes over; one anyone can use carries its code.
    await createCoupon({ code: 'EID15', value: 15, description: 'Eid Mubarak', showInPopup: true });
    expect(await publicOffer()).toMatchObject({ description: 'Eid Mubarak', code: 'EID15' });

    // Once it ends, the one before shows again.
    await Coupon.updateOne({ code: 'EID15' }, { isActive: false });
    expect((await publicOffer()).description).toBe('First Light: our welcome to new readers');
  });

  it('gives a signed-in customer the newest one they can use', async () => {
    await createCoupon({
      code: 'FIRSTLIGHT',
      showInPopup: true,
      firstOrderOnly: true,
      signedInOnly: true,
    });
    const token = await signUp();
    const mine = () => request(app).get('/api/v1/customer/welcome-offer').set(bearer(token));

    expect((await mine()).body).toMatchObject({
      eligible: true,
      offer: { code: 'FIRSTLIGHT', discountType: 'percent', value: 10 },
    });

    expect((await placeOrder({ couponCode: 'FIRSTLIGHT' }, token)).status).toBe(201);
    expect((await mine()).body).toEqual({ eligible: false, offer: null });

    // An offer for everyone still reaches them after their first order.
    await createCoupon({ code: 'EID15', value: 15, showInPopup: true });
    expect((await mine()).body.offer).toMatchObject({ code: 'EID15' });
  });
});
