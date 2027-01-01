import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';

// Capture outgoing email instead of logging it.
const sentMail = vi.hoisted(
  () => [] as Array<{ to: string; subject: string; text: string; headers?: Record<string, string> }>
);
vi.mock('../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async (message: { to: string; subject: string; text: string }) => {
    sentMail.push(message);
  }),
  sendPasswordResetEmail: vi.fn(async () => undefined),
}));

import createApp from '../app.js';
import env from '../config/env.js';
import { listenForTests } from './server.js';
import { signUpConfirmed } from './customerSession.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book from '../modules/books/book.model.js';
import Customer from '../modules/customers/customer.model.js';
import Order from '../modules/orders/order.model.js';
import Counter from '../common/models/counter.js';
import NewsletterSubscriber from '../modules/newsletter/newsletter.model.js';
import StoreSettings, { DEFAULT_SETTINGS } from '../modules/settings/settings.model.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());
const ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };
let adminToken = '';
const admin = () => ({ Authorization: `Bearer ${adminToken}` });

const subscribe = (email: string, name?: string) =>
  request(app).post('/api/v1/newsletter/subscribe').send({ email, name });

const waitForMail = (match: (mail: { to: string; subject: string; text: string }) => boolean) =>
  vi.waitFor(() => {
    const found = sentMail.find(match);
    if (!found) throw new Error('email not sent yet');
    return found;
  });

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
    NewsletterSubscriber.deleteMany({}),
    Customer.deleteMany({}),
    Order.deleteMany({}),
    Book.deleteMany({}),
    Counter.deleteMany({}),
  ]);
  // Off in a new shop; these tests are about it being on (see "switched off").
  await setNewsletter(true);
  sentMail.length = 0;
});

// The shop's settings as saved from the admin, with the switch as given.
const setNewsletter = async (enabled: boolean) => {
  await StoreSettings.deleteMany({});
  await StoreSettings.create({ ...DEFAULT_SETTINGS, newsletter: { enabled } });
};

const bookForOrders = () =>
  Book.create({
    title: { en: 'A Book' },
    description: { en: 'A book.' },
    author: 'Someone',
    price: 300,
    genre: 'fiction',
    language: 'english',
  });

const placeOrder = (bookId: string, extra: Record<string, unknown>) =>
  request(app)
    .post('/api/v1/orders')
    .send({
      items: [{ itemType: 'book', itemId: bookId, quantity: 1 }],
      customerName: 'Mehak',
      customerPhone: '+91-9876543210',
      customerEmail: 'buyer@test.com',
      addressLine: 'House 12',
      locality: 'Rajbagh',
      city: 'Srinagar',
      state: 'Jammu and Kashmir',
      pincode: '190001',
      ...extra,
    });

describe('switched off', () => {
  beforeEach(() => setNewsletter(false));

  it('is off in a new shop, and the shop is told so', async () => {
    await StoreSettings.deleteMany({});
    const settings = await request(app).get('/api/v1/settings');
    expect(settings.body.newsletter).toEqual({ enabled: false });
  });

  it('refuses the footer form and sends nothing', async () => {
    const response = await subscribe('reader@test.com');
    expect(response.status).toBe(409);
    expect(await NewsletterSubscriber.countDocuments()).toBe(0);
    expect(sentMail).toHaveLength(0);
  });

  it('still takes the order when the checkout box was ticked, but adds no one', async () => {
    const book = await bookForOrders();
    const response = await placeOrder(book._id.toString(), { newsletter: true });
    expect(response.status).toBe(201);
    // Give the background sign-up a moment; it should have done nothing.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await NewsletterSubscriber.countDocuments()).toBe(0);
  });

  it('refuses joining from the account, but leaving and old unsubscribe links still work', async () => {
    const session = await signUpConfirmed(app, {
      email: 'mehak@test.com',
      password: 'reader-pass-1',
      name: 'Mehak Shafi',
    });
    const auth = { Authorization: `Bearer ${session.body.token as string}` };
    const join = await request(app)
      .put('/api/v1/customer/newsletter')
      .set(auth)
      .send({ subscribed: true });
    expect(join.status).toBe(409);

    // Someone who joined while it was on.
    await NewsletterSubscriber.create({
      email: 'mehak@test.com',
      source: 'footer',
      unsubscribeToken: 'old-token-from-a-welcome-email',
      subscribedAt: new Date(),
    });
    const leave = await request(app)
      .put('/api/v1/customer/newsletter')
      .set(auth)
      .send({ subscribed: false });
    expect(leave.status).toBe(200);
    expect((await NewsletterSubscriber.findOne().lean())!.status).toBe('unsubscribed');

    await NewsletterSubscriber.updateOne({}, { status: 'subscribed' });
    const link = await request(app)
      .post('/api/v1/newsletter/unsubscribe')
      .send({ token: 'old-token-from-a-welcome-email' });
    expect(link.status).toBe(200);
    expect((await NewsletterSubscriber.findOne().lean())!.status).toBe('unsubscribed');
  });
});

describe('signing up', () => {
  it('adds someone once, welcomes them, and lets them leave with the emailed link', async () => {
    const first = await subscribe('Reader@Test.com', 'Mehak');
    expect(first.status).toBe(200);
    const welcome = await waitForMail((mail) => mail.to === 'reader@test.com');
    expect(welcome.text).toContain('Hi Mehak,');

    // Asking again changes nothing and sends nothing.
    sentMail.length = 0;
    await subscribe('reader@test.com');
    expect(await NewsletterSubscriber.countDocuments()).toBe(1);
    expect(sentMail).toHaveLength(0);

    const token = /token=([\w-]+)/.exec(welcome.text)![1]!;
    // With no API address set, mail apps are pointed at the unsubscribe page.
    expect(welcome.headers).toEqual({
      'List-Unsubscribe': `<${env.frontendUrl}/newsletter/unsubscribe?token=${token}>`,
    });
    const left = await request(app).post('/api/v1/newsletter/unsubscribe').send({ token });
    expect(left.status).toBe(200);
    expect((await NewsletterSubscriber.findOne().lean())!.status).toBe('unsubscribed');

    // An unknown link looks the same, so it reveals nothing.
    const unknown = await request(app)
      .post('/api/v1/newsletter/unsubscribe')
      .send({ token: 'not-a-real-token-at-all' });
    expect(unknown.status).toBe(200);

    // Signing up again welcomes them back.
    await subscribe('reader@test.com');
    expect((await NewsletterSubscriber.findOne().lean())!.status).toBe('subscribed');
  });

  it("offers mail apps one-click unsubscribe when the API's address is set", async () => {
    (env as { apiUrl: string | null }).apiUrl = 'https://api.shop.test';
    try {
      await subscribe('reader@test.com');
      const welcome = await waitForMail((mail) => mail.to === 'reader@test.com');
      const headers = welcome.headers!;
      expect(headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
      const target =
        /^<https:\/\/api\.shop\.test(\/api\/v1\/newsletter\/one-click\?token=[\w-]+)>$/.exec(
          headers['List-Unsubscribe']!
        )![1]!;

      // What Gmail and others send: a form body, the token only in the address.
      const left = await request(app).post(target).type('form').send('List-Unsubscribe=One-Click');
      expect(left.status).toBe(200);
      expect((await NewsletterSubscriber.findOne().lean())!.status).toBe('unsubscribed');

      expect((await request(app).post('/api/v1/newsletter/one-click')).status).toBe(400);
    } finally {
      (env as { apiUrl: string | null }).apiUrl = null;
    }
  });

  it('rejects a bad email', async () => {
    expect((await subscribe('not-an-email')).status).toBe(400);
  });
});

describe('checkout and account', () => {
  it('subscribes from the checkout tick-box, and only when ticked', async () => {
    const book = await bookForOrders();
    const order = (extra: Record<string, unknown>) => placeOrder(book._id.toString(), extra);

    expect((await order({})).status).toBe(201);
    expect(await NewsletterSubscriber.countDocuments()).toBe(0);

    expect((await order({ newsletter: true })).status).toBe(201);
    await vi.waitFor(async () => {
      const saved = await NewsletterSubscriber.findOne().lean();
      if (!saved) throw new Error('not saved yet');
      expect(saved).toMatchObject({ email: 'buyer@test.com', source: 'checkout' });
    });
  });

  it('lets a signed-in customer switch it on and off', async () => {
    const session = await signUpConfirmed(app, {
      email: 'mehak@test.com',
      password: 'reader-pass-1',
      name: 'Mehak Shafi',
    });
    const auth = { Authorization: `Bearer ${session.body.token as string}` };

    expect((await request(app).get('/api/v1/customer/newsletter').set(auth)).body).toEqual({
      subscribed: false,
    });
    await request(app).put('/api/v1/customer/newsletter').set(auth).send({ subscribed: true });
    expect((await request(app).get('/api/v1/customer/newsletter').set(auth)).body.subscribed).toBe(
      true
    );
    expect((await NewsletterSubscriber.findOne().lean())!).toMatchObject({
      source: 'account',
      name: 'Mehak Shafi',
    });

    await request(app).put('/api/v1/customer/newsletter').set(auth).send({ subscribed: false });
    expect((await request(app).get('/api/v1/customer/newsletter').set(auth)).body.subscribed).toBe(
      false
    );
  });
});

describe('admin', () => {
  it('lists subscribers with counts and exports a spreadsheet-safe CSV', async () => {
    await subscribe('a@test.com', 'Asha');
    await subscribe('b@test.com', '=HYPERLINK("http://evil")');
    await subscribe('c@test.com');
    await NewsletterSubscriber.updateOne({ email: 'c@test.com' }, { status: 'unsubscribed' });

    const list = await request(app).get('/api/v1/admin/newsletter').set(admin());
    expect(list.body).toMatchObject({ total: 2, counts: { subscribed: 2, unsubscribed: 1 } });

    const csv = await request(app).get('/api/v1/admin/newsletter/export.csv').set(admin());
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    const lines = csv.text.trim().split('\r\n');
    expect(lines[0]).toBe('"email","name","source","subscribed_at"');
    expect(lines).toHaveLength(3);
    // A formula in a name is defused, not run by the spreadsheet.
    expect(csv.text).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv.text).not.toContain('c@test.com');

    expect((await request(app).get('/api/v1/admin/newsletter')).status).toBe(401);
  });
});
