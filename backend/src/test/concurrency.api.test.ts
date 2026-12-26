import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.mock('../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async () => undefined),
  sendPasswordResetEmail: vi.fn(async () => undefined),
  logUnsentSecret: vi.fn(),
}));

import createApp from '../app.js';
import { listenForTests } from './server.js';
import Book from '../modules/books/book.model.js';
import Order from '../modules/orders/order.model.js';
import Counter from '../common/models/counter.js';
import GiftCard from '../modules/gift-cards/giftCard.model.js';
import StockMovement from '../modules/inventory/stockMovement.model.js';
import StoreSettings, { DEFAULT_SETTINGS } from '../modules/settings/settings.model.js';
import { drainBackgroundTasks } from '../common/utils/backgroundTasks.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Two different customers acting at the same moment, each with their own
// checkout (no shared Idempotency-Key): the shop must never sell what it
// doesn't have, nor spend a gift card twice.

const app = await listenForTests(createApp());
let bookId = '';

const buyer = (n: number) => ({
  customerName: `Buyer ${n}`,
  customerPhone: `+91-98765432${10 + n}`,
  customerEmail: `buyer${n}@test.com`,
  addressLine: 'House 12, Lane 3',
  locality: 'Rajbagh',
  city: 'Srinagar',
  state: 'Jammu and Kashmir',
  pincode: '190001',
  paymentPlan: 'cod',
});
const order = (n: number, extra: Record<string, unknown> = {}) =>
  request(app)
    .post('/api/v1/orders')
    .send({ items: [{ itemType: 'book', itemId: bookId, quantity: 1 }], ...buyer(n), ...extra });

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Promise.all([
    Book.deleteMany({}),
    Order.deleteMany({}),
    Counter.deleteMany({}),
    GiftCard.deleteMany({}),
    StockMovement.deleteMany({}),
  ]);
  await StoreSettings.findOneAndUpdate(
    { key: 'store' },
    { ...DEFAULT_SETTINGS, cod: { enabled: true, fee: 0, maxOrderTotal: null, localOnly: false } },
    { upsert: true }
  );
});

afterEach(async () => {
  await drainBackgroundTasks();
});

const createBook = async (stock: number) => {
  bookId = (
    await Book.create({
      title: { en: 'The Last Copy' },
      description: { en: 'x' },
      author: 'A',
      price: 500,
      genre: 'fiction',
      language: 'english',
      stock,
    })
  )._id.toString();
};

describe('people buying at the same moment', () => {
  it('sells the last copy to exactly one of several buyers', async () => {
    await createBook(1);
    const responses = await Promise.all([1, 2, 3, 4, 5].map((n) => order(n)));

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
    expect(await Order.countDocuments()).toBe(1);
    expect((await Book.findById(bookId).lean())!.stock).toBe(0);
    expect(await StockMovement.countDocuments()).toBe(1);
  });

  it('spends a gift card once when two orders use it at the same moment', async () => {
    await createBook(10);
    await GiftCard.create({
      code: 'GIFT-CCCC-DDDD',
      initialValue: 300,
      balance: 300,
      expiresAt: new Date(Date.now() + 365 * 864e5),
    });
    const responses = await Promise.all(
      [1, 2, 3].map((n) => order(n, { giftCardCode: 'GIFT-CCCC-DDDD' }))
    );

    const placed = responses.filter((response) => response.status === 201);
    expect(placed).toHaveLength(1);
    // Refused either way: 409 if the card was spent while this order was
    // being placed, 400 if its price was checked after the card was empty.
    for (const refused of responses.filter((response) => response.status !== 201)) {
      expect([400, 409]).toContain(refused.status);
      expect(refused.body.details[0]).toMatchObject({ path: 'giftCardCode' });
    }
    const card = await GiftCard.findOne({ code: 'GIFT-CCCC-DDDD' }).lean();
    expect(card!.balance).toBe(0);
    expect(await Order.countDocuments({ giftCardAmount: 300 })).toBe(1);
    // The refused orders gave back everything they had taken.
    expect((await Book.findById(bookId).lean())!.stock).toBe(9);
  });
});
