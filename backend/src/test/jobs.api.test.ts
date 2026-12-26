import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';

// Capture outgoing email instead of sending it.
const sentMail = vi.hoisted(() => [] as Array<{ to: string; subject: string; text: string }>);
const resetEmails = vi.hoisted(() => [] as string[]);
vi.mock('../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async (message: { to: string; subject: string; text: string }) => {
    sentMail.push(message);
  }),
  sendPasswordResetEmail: vi.fn(async (to: string) => {
    resetEmails.push(to);
  }),
}));
// Customer links go through their own helper (which skips sending without SMTP).
vi.mock('../modules/customers/customer.emails.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sendCustomerPasswordResetEmail: vi.fn(async (to: string) => {
    resetEmails.push(to);
  }),
}));

import createApp from '../app.js';
import env from '../config/env.js';
import logger from '../common/utils/logger.js';
import { listenForTests } from './server.js';
import { signUpConfirmed } from './customerSession.js';
import { drainBackgroundTasks } from '../common/utils/backgroundTasks.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book from '../modules/books/book.model.js';
import Coupon from '../modules/coupons/coupon.model.js';
import Customer from '../modules/customers/customer.model.js';
import Order from '../modules/orders/order.model.js';
import StockMovement from '../modules/inventory/stockMovement.model.js';
import Counter from '../common/models/counter.js';
import StoreSettings, { DEFAULT_SETTINGS } from '../modules/settings/settings.model.js';
import { expireUnpaidOrders } from '../modules/orders/order.service.js';
import { sendCartReminders } from '../modules/customers/cartReminder.service.js';
import { setJobInvokerForTests } from '../modules/jobs/jobs.dispatch.js';
import { startInProcessJobs } from '../modules/jobs/inProcessJobs.js';
import type { JobEvent } from '../modules/jobs/jobs.types.js';
import { runJob } from '../jobs.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());

const address = {
  customerName: 'Mehak',
  customerPhone: '+91-9876543210',
  customerEmail: 'mehak@test.com',
  addressLine: 'House 12',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
};

let bookId = '';

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Promise.all([
    Admin.deleteMany({}),
    Book.deleteMany({}),
    Coupon.deleteMany({}),
    Customer.deleteMany({}),
    Order.deleteMany({}),
    StockMovement.deleteMany({}),
    Counter.deleteMany({}),
    StoreSettings.deleteMany({}),
  ]);
  sentMail.length = 0;
  resetEmails.length = 0;
  bookId = (
    await Book.create({
      title: { en: 'The Alchemist' },
      description: { en: 'A shepherd boy.' },
      author: 'Paulo Coelho',
      price: 500,
      genre: 'fiction',
      language: 'english',
      stock: 3,
    })
  )._id.toString();
});

afterEach(async () => {
  await drainBackgroundTasks();
  env.razorpay = null;
  (env as { jobsFunctionName: string | null }).jobsFunctionName = null;
  setJobInvokerForTests(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('in-process jobs switch', () => {
  it('starts the timers by default and stops them on shutdown', () => {
    const stopped: string[] = [];
    const stop = startInProcessJobs(true, [
      () => () => stopped.push('expiry'),
      () => () => stopped.push('reminders'),
    ]);
    stop();
    expect(stopped).toEqual(['expiry', 'reminders']);
  });

  it('starts nothing when switched off', () => {
    const start = vi.fn(() => () => undefined);
    startInProcessJobs(false, [start, start])();
    expect(start).not.toHaveBeenCalled();
  });

  it('reads IN_PROCESS_JOBS=false from the environment', async () => {
    vi.resetModules();
    vi.stubEnv('IN_PROCESS_JOBS', 'false');
    const { default: freshEnv } = await import('../config/env.js');
    expect(freshEnv.inProcessJobs).toBe(false);
    vi.unstubAllEnvs();
    vi.resetModules();
    expect(env.inProcessJobs).toBe(true);
  });
});

describe('order expiry job', () => {
  const placeOnlineOrder = async (extra: Record<string, unknown> = {}) => {
    env.razorpay = { keyId: 'rzp_test_key', keySecret: 'test_secret', webhookSecret: null };
    const realFetch = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (!url.startsWith('https://api.razorpay.com/')) return realFetch(input, init);
        if (url.endsWith('/orders') && init?.method === 'POST') {
          const body = JSON.parse(String(init.body)) as { amount: number };
          return new Response(
            JSON.stringify({ id: `order_${Math.random()}`, amount: body.amount, currency: 'INR' }),
            { status: 200 }
          );
        }
        // Nothing paid at Razorpay.
        return new Response(JSON.stringify({ items: [] }), { status: 200 });
      })
    );
    const placed = await request(app)
      .post('/api/v1/orders')
      .send({ items: [{ itemType: 'book', itemId: bookId, quantity: 2 }], ...address, ...extra });
    expect(placed.status).toBe(201);
    await Order.updateOne(
      { _id: placed.body._id },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    return placed.body._id as string;
  };

  it('expires each order once, however many runs overlap', async () => {
    await Coupon.create({ code: 'TEN', discountType: 'percent', value: 10 });
    const orderId = await placeOnlineOrder({ couponCode: 'TEN' });
    expect((await Book.findById(bookId).lean())!.stock).toBe(1);
    expect((await Coupon.findOne({ code: 'TEN' }).lean())!.usedCount).toBe(1);

    // In-process timers and Lambda schedules all firing at the same moment.
    const counts = await Promise.all([
      expireUnpaidOrders(),
      expireUnpaidOrders(),
      runJob({ job: 'order-expiry' }),
      runJob({ job: 'order-expiry' }),
    ]);

    expect(counts.reduce((a, b) => a + b, 0)).toBe(1);
    const order = await Order.findById(orderId).lean();
    expect(order!.status).toBe('expired');
    expect(order!.statusHistory.filter((e) => e.status === 'expired')).toHaveLength(1);
    // Stock and the coupon use come back exactly once.
    expect((await Book.findById(bookId).lean())!.stock).toBe(3);
    expect(await StockMovement.countDocuments({ reason: 'order_expired' })).toBe(1);
    expect((await Coupon.findOne({ code: 'TEN' }).lean())!.usedCount).toBe(0);

    // And a repeated run later finds nothing to do.
    expect(await runJob({ job: 'order-expiry' })).toBe(0);
  });

  it('runs the payment check (nothing to do without Razorpay keys)', async () => {
    expect(await runJob({ job: 'payment-reconcile' })).toBe(0);
  });
});

describe('cart reminder job', () => {
  it('emails each abandoned cart once, however many runs overlap', async () => {
    const registered = await signUpConfirmed(app, {
      email: 'mehak@test.com',
      password: 'reader-pass-1',
      name: 'Mehak Shafi',
    });
    await request(app)
      .put('/api/v1/customer/cart')
      .set('Authorization', `Bearer ${registered.body.token as string}`)
      .send({ items: [{ itemType: 'book', itemId: bookId, quantity: 1 }] });
    await Customer.updateMany(
      {},
      {
        $set: {
          emailVerifiedAt: new Date(),
          cartUpdatedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
        },
      }
    );
    await StoreSettings.findOneAndUpdate(
      { key: 'store' },
      { ...DEFAULT_SETTINGS, cartReminders: { enabled: true, delayHours: 24 } },
      { upsert: true }
    );
    await drainBackgroundTasks();
    sentMail.length = 0;

    const counts = await Promise.all([
      sendCartReminders(),
      sendCartReminders(),
      runJob({ job: 'cart-reminders' }),
      runJob({ job: 'cart-reminders' }),
    ]);

    expect(counts.reduce((a, b) => a + b, 0)).toBe(1);
    expect(sentMail.filter((m) => m.subject.includes('Still thinking'))).toHaveLength(1);
    expect(await runJob({ job: 'cart-reminders' })).toBe(0);
  });
});

describe('password reset on Lambda', () => {
  const ADMIN_EMAIL = 'admin@test.com';
  const CUSTOMER_EMAIL = 'reader@test.com';
  let invoked: JobEvent[] = [];

  beforeEach(async () => {
    invoked = [];
    (env as { jobsFunctionName: string | null }).jobsFunctionName = 'lantern-jobs-test';
    setJobInvokerForTests(async (event) => {
      invoked.push(event);
    });
    await Admin.create({
      email: ADMIN_EMAIL,
      passwordHash: await hashPassword('admin-secret-1'),
      role: 'admin',
      isActive: true,
    });
    await Customer.create({
      email: CUSTOMER_EMAIL,
      name: 'Reader',
      passwordHash: await hashPassword('reader-pass-1'),
      isActive: true,
    });
  });

  const resetsSentTo = () => [...resetEmails];

  const forgot = (path: string, email: string) =>
    request(app).post(`/api/v1/${path}/forgot-password`).send({ email });

  it.each([
    ['admin/auth', ADMIN_EMAIL, 'admin'],
    ['customer', CUSTOMER_EMAIL, 'customer'],
  ] as const)(
    '%s: hands every request to the jobs function and answers the same',
    async (path, email, audience) => {
      const known = await forgot(path, email);
      const unknown = await forgot(path, 'nobody@test.com');

      expect(known.status).toBe(200);
      expect(unknown.status).toBe(known.status);
      expect(unknown.body).toEqual(known.body);

      // Both requests invoked the job; neither looked the account up itself.
      expect(invoked).toEqual([
        { job: 'password-reset', audience, email },
        { job: 'password-reset', audience, email: 'nobody@test.com' },
      ]);
      await drainBackgroundTasks();
      expect(resetsSentTo()).toEqual([]);
      const model = audience === 'admin' ? Admin : Customer;
      expect((await model.findOne({ email }).lean())!.passwordResetTokenHash ?? null).toBeNull();

      // The job does the lookup: a link for the real account, nothing else.
      for (const event of invoked) await runJob(event);
      expect(resetsSentTo()).toEqual([email]);
      expect((await model.findOne({ email }).lean())!.passwordResetTokenHash).toEqual(
        expect.any(String)
      );
    }
  );

  it('still answers the same when the hand-off fails, and logs it', async () => {
    const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    setJobInvokerForTests(async () => {
      throw new Error('Lambda throttled');
    });

    const known = await forgot('admin/auth', ADMIN_EMAIL);
    const unknown = await forgot('admin/auth', 'nobody@test.com');

    expect(known.status).toBe(200);
    expect(unknown.body).toEqual(known.body);
    expect(error).toHaveBeenCalledWith(
      expect.objectContaining({ audience: 'admin' }),
      'Failed to queue password reset'
    );
    // The email address is never written to the log.
    expect(JSON.stringify(error.mock.calls)).not.toContain(ADMIN_EMAIL);
  });

  it('runs the reset in the background when no jobs function is set', async () => {
    (env as { jobsFunctionName: string | null }).jobsFunctionName = null;
    expect((await forgot('admin/auth', ADMIN_EMAIL)).status).toBe(200);
    await drainBackgroundTasks();
    expect(invoked).toEqual([]);
    expect(resetsSentTo()).toEqual([ADMIN_EMAIL]);
  });
});
