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
import Book, { type BookLean } from '../modules/books/book.model.js';
import Order from '../modules/orders/order.model.js';
import Coupon from '../modules/coupons/coupon.model.js';
import GiftCard from '../modules/gift-cards/giftCard.model.js';
import Customer from '../modules/customers/customer.model.js';
import StockMovement from '../modules/inventory/stockMovement.model.js';
import Counter from '../common/models/counter.js';
import StoreSettings, { DEFAULT_SETTINGS } from '../modules/settings/settings.model.js';
import { sendCartReminders } from '../modules/customers/cartReminder.service.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());
const ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };
let adminToken = '';
const admin = () => ({ Authorization: `Bearer ${adminToken}` });

const address = {
  customerName: 'Mehak',
  customerPhone: '+91-9876543210',
  customerEmail: 'mehak@test.com',
  addressLine: 'House 12, Lane 3',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
};

let book: BookLean;
const line = (quantity = 1) => ({ itemType: 'book', itemId: book._id.toString(), quantity });

const register = async () => {
  const response = await signUpConfirmed(app, {
    email: 'mehak@test.com',
    password: 'reader-pass-1',
    name: 'Mehak Shafi',
  });
  return { Authorization: `Bearer ${response.body.token as string}` };
};

const placeOrder = (auth: Record<string, string> | null, extra: Record<string, unknown> = {}) => {
  const req = request(app).post('/api/v1/orders');
  if (auth) req.set(auth);
  return req.send({ items: [line()], ...address, ...extra });
};

// Emails go out in the background after the response; wait for them.
const mailWhere = (match: (mail: { to: string; subject: string; text: string }) => boolean) =>
  vi.waitFor(() => {
    const found = sentMail.find(match);
    if (!found) throw new Error('email not sent yet');
    return found;
  });

const setSettings = (overrides: Record<string, unknown>) =>
  StoreSettings.findOneAndUpdate(
    { key: 'store' },
    { ...DEFAULT_SETTINGS, ...overrides },
    { upsert: true }
  );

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
    Order.deleteMany({}),
    Coupon.deleteMany({}),
    GiftCard.deleteMany({}),
    Customer.deleteMany({}),
    StockMovement.deleteMany({}),
    Counter.deleteMany({}),
    StoreSettings.deleteMany({}),
  ]);
  sentMail.length = 0;
  book = (
    await Book.create({
      title: { en: 'The Alchemist' },
      description: { en: 'A shepherd boy.' },
      author: 'Paulo Coelho',
      price: 500,
      genre: 'fiction',
      language: 'english',
      stock: 5,
    })
  ).toObject() as unknown as BookLean;
});

describe('customer cancel', () => {
  it('cancels a placed order, gives the coupon use back and emails both sides', async () => {
    await setSettings({ notificationEmail: 'shop@test.com' });
    await Coupon.create({ code: 'TEN', discountType: 'percent', value: 10 });
    const auth = await register();
    const placed = await placeOrder(auth, { couponCode: 'TEN' });
    expect(placed.status).toBe(201);
    expect((await Coupon.findOne().lean())!.usedCount).toBe(1);

    const id = placed.body._id as string;
    const before = await request(app).get(`/api/v1/customer/orders/${id}`).set(auth);
    expect(before.body.canCancel).toBe(true);

    sentMail.length = 0;
    const cancelled = await request(app)
      .post(`/api/v1/customer/orders/${id}/cancel`)
      .set(auth)
      .send({ reason: 'Ordered twice' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body).toMatchObject({ status: 'cancelled', canCancel: false });
    expect((await Coupon.findOne().lean())!.usedCount).toBe(0);

    const stored = await Order.findById(id).lean();
    expect(stored!.statusHistory.at(-1)!.note).toBe('Cancelled by the customer: Ordered twice');
    await mailWhere((mail) => mail.to === 'mehak@test.com' && /cancelled$/.test(mail.subject));
    await mailWhere(
      (mail) => mail.to === 'shop@test.com' && /cancelled by the customer/.test(mail.subject)
    );
  });

  it("won't cancel once the shop has started packing, or someone else's order", async () => {
    const auth = await register();
    const id = (await placeOrder(auth)).body._id as string;
    await Order.updateOne({ _id: id }, { $set: { status: 'packed' } });

    const packed = await request(app)
      .post(`/api/v1/customer/orders/${id}/cancel`)
      .set(auth)
      .send({});
    expect(packed.status).toBe(400);

    const guestId = (await placeOrder(null)).body._id as string;
    const notMine = await request(app)
      .post(`/api/v1/customer/orders/${guestId}/cancel`)
      .set(auth)
      .send({});
    expect(notMine.status).toBe(404);
  });
});

describe('returns', () => {
  const deliver = (id: string, daysAgo: number) =>
    Order.updateOne(
      { _id: id },
      {
        $set: {
          status: 'delivered',
          paymentStatus: 'paid',
          'shipment.deliveredAt': new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
        },
      }
    );

  it('lets the customer ask once within the window, and the shop decide', async () => {
    await setSettings({ notificationEmail: 'shop@test.com' });
    const auth = await register();
    const id = (await placeOrder(auth)).body._id as string;

    const tooSoon = await request(app)
      .post(`/api/v1/customer/orders/${id}/return`)
      .set(auth)
      .send({ reason: 'damaged' });
    expect(tooSoon.status).toBe(400);

    await deliver(id, 2);
    const asked = await request(app)
      .post(`/api/v1/customer/orders/${id}/return`)
      .set(auth)
      .send({ reason: 'damaged', details: 'Cover torn' });
    expect(asked.status).toBe(200);
    expect(asked.body).toMatchObject({
      canRequestReturn: false,
      returnRequest: { reason: 'damaged', details: 'Cover torn', status: 'requested' },
    });
    expect((await Order.findById(id).lean())!.needsAttention).toBe(true);

    const again = await request(app)
      .post(`/api/v1/customer/orders/${id}/return`)
      .set(auth)
      .send({ reason: 'other' });
    expect(again.status).toBe(400);

    sentMail.length = 0;
    const decided = await request(app)
      .post(`/api/v1/admin/orders/${id}/return`)
      .set(admin())
      .send({ decision: 'approved', note: 'We will send a courier' });
    expect(decided.status).toBe(200);
    expect(decided.body).toMatchObject({
      needsAttention: false,
      returnRequest: { status: 'approved', resolutionNote: 'We will send a courier' },
    });
    await mailWhere((mail) => /: approved$/.test(mail.subject));

    const twice = await request(app)
      .post(`/api/v1/admin/orders/${id}/return`)
      .set(admin())
      .send({ decision: 'declined' });
    expect(twice.status).toBe(400);
  });

  it('closes the window after a week', async () => {
    const auth = await register();
    const id = (await placeOrder(auth)).body._id as string;
    await deliver(id, 8);
    const late = await request(app)
      .post(`/api/v1/customer/orders/${id}/return`)
      .set(auth)
      .send({ reason: 'changed_mind' });
    expect(late.status).toBe(400);
    expect(late.body.details[0].msg).toMatch(/within 7 days/);
  });

  it('follows the shop settings: window length, change-of-mind and switched off', async () => {
    const auth = await register();
    const id = (await placeOrder(auth)).body._id as string;
    await deliver(id, 10);
    const ask = (reason: string) =>
      request(app).post(`/api/v1/customer/orders/${id}/return`).set(auth).send({ reason });
    const view = async () =>
      (await request(app).get(`/api/v1/customer/orders/${id}`).set(auth)).body as {
        canRequestReturn: boolean;
      };

    // A longer window lets a 10-day-old delivery through…
    await setSettings({ returns: { enabled: true, changeOfMind: false, windowDays: 14 } });
    expect((await view()).canRequestReturn).toBe(true);
    // …but only for problems once change-of-mind returns are off.
    const unwanted = await ask('changed_mind');
    expect(unwanted.status).toBe(400);
    expect(unwanted.body.details[0]).toMatchObject({ path: 'reason' });

    // Switched off: nothing can be requested, whatever the reason.
    await setSettings({ returns: { enabled: false, changeOfMind: true, windowDays: 14 } });
    expect((await view()).canRequestReturn).toBe(false);
    const off = await ask('damaged');
    expect(off.status).toBe(400);
    expect(off.body.details[0].msg).toMatch(/message us/i);

    // Back on: a problem return goes through.
    await setSettings({ returns: { enabled: true, changeOfMind: false, windowDays: 14 } });
    const damaged = await ask('damaged');
    expect(damaged.status).toBe(200);
    expect(damaged.body.returnRequest).toMatchObject({ reason: 'damaged', status: 'requested' });
  });
});

describe('cash on delivery', () => {
  const cod = { enabled: true, fee: 40, maxOrderTotal: 3000, localOnly: true };

  it('is offered locally, adds its fee, takes stock at once and ships unpaid', async () => {
    await setSettings({ cod });
    const quote = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [line()], state: 'Jammu and Kashmir', paymentPlan: 'cod' });
    expect(quote.body.cod).toEqual({ available: true, fee: 40, reason: null });
    expect(quote.body.codFee).toBe(40);
    expect(quote.body.total).toBe(500 + quote.body.deliveryCharge + 40);

    const placed = await placeOrder(null, { paymentPlan: 'cod' });
    expect(placed.status).toBe(201);
    const stored = await Order.findById(placed.body._id).lean();
    expect(stored).toMatchObject({ paymentPlan: 'cod', codFee: 40, paymentStatus: 'unpaid' });
    expect(stored!.items[0]!.stockDeducted).toBe(true);
    expect((await Book.findById(book._id).lean())!.stock).toBe(4);

    const shipped = await request(app)
      .patch(`/api/v1/admin/orders/${placed.body._id as string}/status`)
      .set(admin())
      .send({ status: 'shipped', courier: 'India Post', trackingNumber: 'EE123' });
    expect(shipped.status).toBe(200);

    // Cancelling puts the copy back.
    await Order.updateOne({ _id: placed.body._id }, { $set: { status: 'placed' } });
    await request(app)
      .patch(`/api/v1/admin/orders/${placed.body._id as string}/status`)
      .set(admin())
      .send({ status: 'cancelled' });
    expect((await Book.findById(book._id).lean())!.stock).toBe(5);
  });

  it('is refused outside the local states, above the limit, or when switched off', async () => {
    await setSettings({ cod });
    const far = await placeOrder(null, { paymentPlan: 'cod', state: 'Kerala' });
    expect(far.status).toBe(400);
    expect(far.body.details[0]).toMatchObject({ path: 'paymentPlan' });

    await setSettings({ cod: { ...cod, maxOrderTotal: 1000 } });
    const big = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [line(5)], state: 'Jammu and Kashmir', paymentPlan: 'cod' });
    expect(big.body.cod.available).toBe(false);
    expect(big.body.codFee).toBe(0);

    await setSettings({ cod: { ...cod, enabled: false } });
    const off = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [line()], state: 'Jammu and Kashmir' });
    expect(off.body.cod).toMatchObject({ available: false, reason: null });
  });
});

describe('order emails', () => {
  it('confirms a new order to the customer, and tells them when it is paid and delivered', async () => {
    const placed = await placeOrder(null);
    const number = placed.body.orderNumber as string;
    await mailWhere(
      (mail) => mail.to === 'mehak@test.com' && mail.subject === `Order ${number} confirmed`
    );

    sentMail.length = 0;
    const id = placed.body._id as string;
    await request(app)
      .patch(`/api/v1/admin/orders/${id}/payment`)
      .set(admin())
      .send({ paymentStatus: 'paid', method: 'upi' });
    await mailWhere((mail) => mail.subject === `Payment received for order ${number}`);

    await Order.updateOne({ _id: id }, { $set: { status: 'shipped' } });
    sentMail.length = 0;
    await request(app)
      .patch(`/api/v1/admin/orders/${id}/status`)
      .set(admin())
      .send({ status: 'delivered' });
    await mailWhere((mail) => mail.subject === `Order ${number} delivered`);
  });
});

describe('cart reminders', () => {
  const ageCart = (hoursAgo: number) =>
    Customer.updateMany(
      {},
      {
        $set: {
          emailVerifiedAt: new Date(),
          cartUpdatedAt: new Date(Date.now() - hoursAgo * 60 * 60 * 1000),
        },
      }
    );

  it('sends one reminder for a cart left alone, never twice, and not when switched off', async () => {
    const auth = await register();
    await request(app)
      .put('/api/v1/customer/cart')
      .set(auth)
      .send({ items: [line(2)] });
    await ageCart(30);

    // Off by default.
    expect(await sendCartReminders()).toBe(0);

    await setSettings({ cartReminders: { enabled: true, delayHours: 24 } });
    sentMail.length = 0;
    expect(await sendCartReminders()).toBe(1);
    expect(sentMail[0]!.text).toContain('2 × The Alchemist');
    expect(await sendCartReminders()).toBe(0);

    // Re-saving the same cart doesn't start a new reminder.
    await request(app)
      .put('/api/v1/customer/cart')
      .set(auth)
      .send({ items: [line(2)] });
    await ageCart(30);
    expect((await Customer.findOne().lean())!.cartReminderSentAt).not.toBeNull();

    // A real change does, unless the customer opted out.
    await request(app)
      .put('/api/v1/customer/cart')
      .set(auth)
      .send({ items: [line(3)] });
    await ageCart(30);
    await request(app)
      .patch('/api/v1/customer/me')
      .set(auth)
      .send({ name: 'Mehak Shafi', phone: '', cartReminders: false });
    expect(await sendCartReminders()).toBe(0);
  });

  it('stops with the one-click link in the reminder, without signing in', async () => {
    await setSettings({ cartReminders: { enabled: true, delayHours: 24 } });
    const auth = await register();
    await request(app)
      .put('/api/v1/customer/cart')
      .set(auth)
      .send({ items: [line(2)] });
    await ageCart(30);
    sentMail.length = 0;
    expect(await sendCartReminders()).toBe(1);

    const token = /cart-reminders\/unsubscribe\?token=([\w-]+)/.exec(sentMail[0]!.text)![1]!;
    // With no API address set, mail apps are pointed at the unsubscribe page.
    expect(sentMail[0]!.headers).toEqual({
      'List-Unsubscribe': `<${env.frontendUrl}/cart-reminders/unsubscribe?token=${token}>`,
    });
    const left = await request(app)
      .post('/api/v1/customer/cart-reminders/unsubscribe')
      .send({ token });
    expect(left.status).toBe(200);
    expect((await Customer.findOne().lean())!.cartRemindersOptOut).toBe(true);

    // A new cart gets no reminder, and the token stays the same if they opt back in.
    await request(app)
      .put('/api/v1/customer/cart')
      .set(auth)
      .send({ items: [line(3)] });
    await ageCart(30);
    expect(await sendCartReminders()).toBe(0);
    expect((await Customer.findOne().lean())!.cartRemindersToken).toBe(token);

    // A made-up token answers the same and changes nothing.
    const unknown = await request(app)
      .post('/api/v1/customer/cart-reminders/unsubscribe')
      .send({ token: 'not-a-real-token' });
    expect(unknown.status).toBe(200);
  });

  it("offers mail apps one-click unsubscribe when the API's address is set", async () => {
    (env as { apiUrl: string | null }).apiUrl = 'https://api.shop.test';
    try {
      await setSettings({ cartReminders: { enabled: true, delayHours: 24 } });
      const auth = await register();
      await request(app)
        .put('/api/v1/customer/cart')
        .set(auth)
        .send({ items: [line(2)] });
      await ageCart(30);
      sentMail.length = 0;
      expect(await sendCartReminders()).toBe(1);

      const headers = sentMail[0]!.headers!;
      expect(headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
      const target =
        /^<https:\/\/api\.shop\.test(\/api\/v1\/customer\/cart-reminders\/one-click\?token=[\w-]+)>$/.exec(
          headers['List-Unsubscribe']!
        )![1]!;

      // What Gmail and others send: a form body, the token only in the address.
      const left = await request(app).post(target).type('form').send('List-Unsubscribe=One-Click');
      expect(left.status).toBe(200);
      expect((await Customer.findOne().lean())!.cartRemindersOptOut).toBe(true);

      const missing = await request(app).post('/api/v1/customer/cart-reminders/one-click');
      expect(missing.status).toBe(400);
    } finally {
      (env as { apiUrl: string | null }).apiUrl = null;
    }
  });

  it('waits for the delay', async () => {
    await setSettings({ cartReminders: { enabled: true, delayHours: 24 } });
    const auth = await register();
    await request(app)
      .put('/api/v1/customer/cart')
      .set(auth)
      .send({ items: [line()] });
    await ageCart(2);
    expect(await sendCartReminders()).toBe(0);
  });
});

describe('public settings', () => {
  it('share the contact, COD and return details the policy pages quote', async () => {
    await setSettings({
      store: {
        name: 'The Lantern Library',
        address: 'Rajbagh, Srinagar',
        phone: '+91 1',
        email: 'shop@test.com',
      },
      legal: { businessName: '', grievanceOfficer: 'Mehak Shafi' },
      cod: { enabled: true, fee: 40, maxOrderTotal: 3000, localOnly: true },
    });
    const response = await request(app).get('/api/v1/settings');
    expect(response.body).toMatchObject({
      contact: {
        // Blank business name falls back to the store name.
        businessName: 'The Lantern Library',
        address: 'Rajbagh, Srinagar',
        email: 'shop@test.com',
        grievanceOfficer: 'Mehak Shafi',
      },
      cod: { enabled: true, fee: 40 },
      returnWindowDays: 7,
    });
  });
});

describe('gift wrap and note', () => {
  it('adds the wrap fee when switched on, and keeps a free note either way', async () => {
    // Off by default: asking for wrap costs nothing and isn't recorded.
    const off = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [line()], state: 'Jammu and Kashmir', giftWrap: true });
    expect(off.body).toMatchObject({ giftWrap: { available: false }, giftWrapFee: 0 });

    await setSettings({ giftWrap: { enabled: true, fee: 50 } });
    const quote = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [line()], state: 'Jammu and Kashmir', giftWrap: true });
    expect(quote.body).toMatchObject({ giftWrap: { available: true, fee: 50 }, giftWrapFee: 50 });
    expect(quote.body.total).toBe(500 + quote.body.deliveryCharge + 50);

    const placed = await placeOrder(null, { giftWrap: true, giftNote: 'Happy Eid, Ammi!' });
    expect(placed.status).toBe(201);
    const stored = await Order.findById(placed.body._id).lean();
    expect(stored).toMatchObject({
      giftWrap: true,
      giftWrapFee: 50,
      giftNote: 'Happy Eid, Ammi!',
    });
    expect(stored!.total).toBe(500 + stored!.deliveryCharge + 50);

    // A note without wrapping is free.
    const noteOnly = await placeOrder(null, { giftNote: 'With love' });
    expect(await Order.findById(noteOnly.body._id).lean()).toMatchObject({
      giftWrap: false,
      giftWrapFee: 0,
      giftNote: 'With love',
    });

    const tooLong = await placeOrder(null, { giftNote: 'x'.repeat(301) });
    expect(tooLong.status).toBe(400);
  });
});

describe('guest order link', () => {
  it('lets a guest see, cancel and later return an order with the private link only', async () => {
    const placed = await placeOrder(null);
    const id = placed.body._id as string;
    const token = placed.body.accessToken as string;
    expect(token).toBeTruthy();

    // The confirmation email carries the private link.
    const confirmation = await mailWhere(
      (mail) => mail.to === 'mehak@test.com' && /confirmed$/.test(mail.subject)
    );
    expect(confirmation.text).toContain(`/order/${id}?token=${token}`);

    const seen = await request(app).get(`/api/v1/orders/${id}`).query({ token });
    expect(seen.body).toMatchObject({ canCancel: true, status: 'placed' });

    const wrong = await request(app)
      .post(`/api/v1/orders/${id}/cancel`)
      .query({ token: 'x'.repeat(32) })
      .send({});
    expect(wrong.status).toBe(404);

    const cancelled = await request(app)
      .post(`/api/v1/orders/${id}/cancel`)
      .query({ token })
      .send({ reason: 'Wrong address' });
    expect(cancelled.body).toMatchObject({ status: 'cancelled', canCancel: false });

    // A second order, delivered: the return goes through the link too.
    const second = await placeOrder(null);
    await Order.updateOne(
      { _id: second.body._id },
      {
        $set: {
          status: 'delivered',
          paymentStatus: 'paid',
          'shipment.deliveredAt': new Date(),
        },
      }
    );
    const asked = await request(app)
      .post(`/api/v1/orders/${second.body._id as string}/return`)
      .query({ token: second.body.accessToken as string })
      .send({ reason: 'damaged' });
    expect(asked.body.returnRequest).toMatchObject({ status: 'requested' });

    const receipt = await request(app)
      .get(`/api/v1/orders/${second.body._id as string}/receipt`)
      .query({ token: second.body.accessToken as string });
    expect(receipt.status).toBe(200);
    expect(receipt.headers['content-type']).toBe('application/pdf');
  });
});

describe('gift cards', () => {
  const issue = (body: Record<string, unknown>) =>
    request(app).post('/api/v1/admin/gift-cards').set(admin()).send(body);

  it('issues a card, emails it, and spends it across orders until used up', async () => {
    const issued = await issue({
      value: 700,
      recipientName: 'Asha',
      recipientEmail: 'asha@test.com',
      senderName: 'Mehak',
      message: 'Happy birthday!',
    });
    expect(issued.status).toBe(201);
    const code = issued.body.code as string;
    expect(code).toMatch(/^GIFT-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    const email = await mailWhere((mail) => mail.to === 'asha@test.com');
    expect(email.text).toContain(code);

    // Typed loosely: lower case, spaces instead of dashes.
    const loose = code.toLowerCase().replace(/-/g, ' ');
    const quote = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [line()], state: 'Jammu and Kashmir', giftCardCode: loose });
    const fullTotal = 500 + (quote.body.deliveryCharge as number);
    expect(quote.body.giftCard).toMatchObject({
      code,
      balance: 700,
      applied: Math.min(700, fullTotal),
    });

    // First order: the card covers it all, so it's paid at once.
    const first = await placeOrder(null, { giftCardCode: loose });
    expect(first.status).toBe(201);
    const paid = await Order.findById(first.body._id).lean();
    expect(paid).toMatchObject({
      total: 0,
      giftCardCode: code,
      paymentStatus: 'paid',
      paymentMethod: 'gift_card',
    });
    let card = await request(app).get('/api/v1/admin/gift-cards').set(admin());
    expect(card.body.items[0].balance).toBe(700 - fullTotal);

    // Second order: the rest of the balance, then pay the difference.
    const second = await placeOrder(null, { giftCardCode: code });
    const partly = await Order.findById(second.body._id).lean();
    expect(partly).toMatchObject({ giftCardAmount: 700 - fullTotal, paymentStatus: 'unpaid' });
    expect(partly!.total).toBe(fullTotal - (700 - fullTotal));

    // Used up now.
    const empty = await placeOrder(null, { giftCardCode: code });
    expect(empty.status).toBe(400);
    expect(empty.body.details[0]).toMatchObject({ path: 'giftCardCode' });

    // Cancelling the second order puts its share back.
    await request(app)
      .patch(`/api/v1/admin/orders/${second.body._id as string}/status`)
      .set(admin())
      .send({ status: 'cancelled' });
    card = await request(app).get('/api/v1/admin/gift-cards').set(admin());
    expect(card.body.items[0].balance).toBe(700 - fullTotal);
  });

  it("puts a refunded order's gift card share back on the card, once", async () => {
    const issued = await issue({ value: 5000, sendEmail: false });
    const code = issued.body.code as string;
    const balance = async () =>
      (
        (await request(app).get('/api/v1/admin/gift-cards').set(admin())).body.items[0] as {
          balance: number;
        }
      ).balance;
    const setStatus = (id: string, status: string) =>
      request(app).patch(`/api/v1/admin/orders/${id}/status`).set(admin()).send({ status });
    const markRefunded = (id: string) =>
      request(app)
        .patch(`/api/v1/admin/orders/${id}/payment`)
        .set(admin())
        .send({ paymentStatus: 'refunded' });

    // Returned: the card share comes back when the refund is recorded.
    const returned = (await placeOrder(null, { giftCardCode: code })).body._id as string;
    const spent = 5000 - (await balance());
    expect(spent).toBeGreaterThan(0);
    await Order.updateOne({ _id: returned }, { $set: { status: 'delivered' } });
    expect((await setStatus(returned, 'returned')).status).toBe(200);
    expect(await balance()).toBe(5000 - spent);
    expect((await markRefunded(returned)).status).toBe(200);
    expect(await balance()).toBe(5000);

    // Cancelled: back on cancelling, and not a second time on the refund.
    const cancelled = (await placeOrder(null, { giftCardCode: code })).body._id as string;
    expect(await balance()).toBe(5000 - spent);
    await setStatus(cancelled, 'cancelled');
    expect(await balance()).toBe(5000);
    expect((await markRefunded(cancelled)).status).toBe(200);
    expect(await balance()).toBe(5000);
  });

  it('refuses unknown or switched-off cards, and too-short validity', async () => {
    expect((await placeOrder(null, { giftCardCode: 'GIFT-AAAA-BBBB' })).status).toBe(400);
    const issued = await issue({ value: 500, sendEmail: false });
    await request(app)
      .patch(`/api/v1/admin/gift-cards/${issued.body._id as string}`)
      .set(admin())
      .send({ isActive: false });
    const off = await request(app)
      .post('/api/v1/orders/quote')
      .send({ items: [line()], giftCardCode: issued.body.code });
    expect(off.body).toMatchObject({
      giftCardAmount: 0,
      giftCardError: "That gift card code isn't valid",
    });

    const soon = await issue({
      value: 500,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(soon.status).toBe(400);
  });
});
