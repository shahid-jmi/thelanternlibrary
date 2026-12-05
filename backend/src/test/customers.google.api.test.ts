import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Customer from '../modules/customers/customer.model.js';
import Order from '../modules/orders/order.model.js';
import Book from '../modules/books/book.model.js';
import type { GoogleProfile } from '../modules/customers/google.verifier.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Google's token check needs the network and a real Google-signed token, so
// the verifier is replaced: each test says which profile a token resolves to.
const profiles = new Map<string, GoogleProfile>();
vi.mock('../modules/customers/google.verifier.js', () => ({
  verifyGoogleIdToken: async (token: string) => profiles.get(token) ?? null,
}));

const app = await listenForTests(createApp());

const google = (credential: string, intent?: 'signin' | 'signup') =>
  request(app).post('/api/v1/customer/google').send({ credential, intent });

const MEHAK: GoogleProfile = {
  googleId: 'google-sub-1',
  email: 'mehak@gmail.com',
  emailVerified: true,
  name: 'Mehak Shah',
};

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  profiles.clear();
  profiles.set('mehak-token', MEHAK);
  await Promise.all([Customer.deleteMany({}), Order.deleteMany({}), Book.deleteMany({})]);
});

describe('POST /api/v1/customer/google', () => {
  it('creates a verified, password-less account on first sign-in', async () => {
    const response = await google('mehak-token');
    expect(response.status).toBe(200);
    expect(response.body.isNewAccount).toBe(true);
    expect(response.body.customer).toMatchObject({
      email: 'mehak@gmail.com',
      name: 'Mehak Shah',
      emailVerified: true,
      hasPassword: false,
      googleLinked: true,
    });

    const again = await google('mehak-token');
    expect(again.body.isNewAccount).toBe(false);
    expect(await Customer.countDocuments()).toBe(1);
  });

  it('links Google to an existing confirmed account and keeps its password', async () => {
    await request(app)
      .post('/api/v1/customer/register')
      .send({ email: 'mehak@gmail.com', password: 'reader-pass-1', name: 'Mehak' });
    await Customer.updateOne({}, { emailVerifiedAt: new Date() });

    const response = await google('mehak-token');
    expect(response.body.isNewAccount).toBe(false);
    expect(response.body.customer).toMatchObject({
      hasPassword: true,
      googleLinked: true,
      emailVerified: true,
      name: 'Mehak',
    });
    expect(await Customer.countDocuments()).toBe(1);

    const passwordLogin = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@gmail.com', password: 'reader-pass-1' });
    expect(passwordLogin.status).toBe(200);
  });

  it('takes over an unconfirmed account for the real owner, removing the old password and sessions', async () => {
    // Someone registered the Gmail address without ever confirming it.
    const squatter = await request(app)
      .post('/api/v1/customer/register')
      .send({ email: 'mehak@gmail.com', password: 'squatter-pass-1', name: 'Not Mehak' });

    const response = await google('mehak-token');
    expect(response.body.isNewAccount).toBe(false);
    expect(response.body.customer).toMatchObject({
      hasPassword: false,
      googleLinked: true,
      emailVerified: true,
    });

    const oldPassword = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@gmail.com', password: 'squatter-pass-1' });
    expect(oldPassword.status).toBe(401);

    const oldSession = await request(app)
      .get('/api/v1/customer/me')
      .set('Authorization', `Bearer ${squatter.body.token}`);
    expect(oldSession.status).toBe(401);
  });

  it('rejects a token Google did not verify, or an unverified Google email', async () => {
    expect((await google('forged-token')).status).toBe(401);

    profiles.set('unverified-token', { ...MEHAK, emailVerified: false });
    expect((await google('unverified-token')).status).toBe(401);
    expect(await Customer.countDocuments()).toBe(0);
  });

  it('links earlier guest orders placed with the Google email', async () => {
    const book = await Book.create({
      title: { en: 'The Alchemist' },
      description: { en: 'A story.' },
      author: 'Paulo Coelho',
      price: 400,
      genre: 'fiction',
      language: 'english',
      coverImage: { url: 'https://covers.test.example.com/x.webp', key: null },
    });
    await request(app)
      .post('/api/v1/orders')
      .send({
        items: [{ itemType: 'book', itemId: book._id.toString(), quantity: 1 }],
        customerName: 'Mehak',
        customerPhone: '9876543210',
        customerEmail: 'mehak@gmail.com',
        addressLine: 'House 12',
        locality: 'Rajbagh',
        city: 'Srinagar',
        state: 'Jammu and Kashmir',
        pincode: '190001',
      });

    const { body } = await google('mehak-token');
    const orders = await request(app)
      .get('/api/v1/customer/orders')
      .set('Authorization', `Bearer ${body.token}`);
    expect(orders.body.total).toBe(1);
  });

  it('tells a Google-only account to use Google instead of a password', async () => {
    await google('mehak-token');
    const response = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@gmail.com', password: 'anything-1' });
    expect(response.status).toBe(401);
    expect(response.body.message).toMatch(/Google/);
  });

  it('lets a Google-only account set a first password without a current one', async () => {
    const { body } = await google('mehak-token');
    const set = await request(app)
      .post('/api/v1/customer/change-password')
      .set('Authorization', `Bearer ${body.token}`)
      .send({ newPassword: 'first-pass-1' });
    expect(set.status).toBe(200);
    expect(set.body.customer.hasPassword).toBe(true);

    const login = await request(app)
      .post('/api/v1/customer/login')
      .send({ email: 'mehak@gmail.com', password: 'first-pass-1' });
    expect(login.status).toBe(200);

    // Now that a password exists, changing it needs the current one.
    const noCurrent = await request(app)
      .post('/api/v1/customer/change-password')
      .set('Authorization', `Bearer ${set.body.token}`)
      .send({ newPassword: 'second-pass-2' });
    expect(noCurrent.status).toBe(400);
  });

  it('from the sign-in page, asks before creating an account', async () => {
    const first = await google('mehak-token', 'signin');
    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      status: 'no_account',
      email: 'mehak@gmail.com',
      name: 'Mehak Shah',
    });
    expect(await Customer.countDocuments()).toBe(0);

    // The customer confirms; the page sends the same Google credential again.
    const confirmed = await google('mehak-token', 'signup');
    expect(confirmed.body).toMatchObject({ status: 'signed_in', isNewAccount: true });

    // Now the sign-in page signs straight in.
    const later = await google('mehak-token', 'signin');
    expect(later.body).toMatchObject({ status: 'signed_in', isNewAccount: false });
  });

  it('from the sign-up page, signs an existing customer in', async () => {
    await google('mehak-token', 'signup');
    const again = await google('mehak-token', 'signup');
    expect(again.body).toMatchObject({ status: 'signed_in', isNewAccount: false });
    expect(await Customer.countDocuments()).toBe(1);
  });
});
