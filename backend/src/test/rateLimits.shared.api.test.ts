import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.mock('../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async () => undefined),
  sendPasswordResetEmail: vi.fn(async () => undefined),
}));

import createApp from '../app.js';
import { listenForTests } from './server.js';
import Book from '../modules/books/book.model.js';
import RateLimitHit from '../common/rateLimit/rateLimitHit.model.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// The limits counted in MongoDB, so every Lambda container shares them.
const app = await listenForTests(createApp());
let bookId: string;

beforeAll(async () => {
  vi.stubEnv('TEST_RATE_LIMITS', 'true');
  await startTestDatabase();
  bookId = (
    await Book.create({
      title: { en: 'The Alchemist' },
      description: { en: 'A shepherd boy.' },
      author: 'Paulo Coelho',
      price: 500,
      genre: 'fiction',
      language: 'english',
    })
  )._id.toString();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await stopTestDatabase();
});

beforeEach(async () => {
  await RateLimitHit.deleteMany({});
});

const repeat = async (times: number, send: () => request.Test) => {
  let last: request.Response | undefined;
  for (let index = 0; index < times; index += 1) last = await send();
  return last!;
};

describe('shared rate limits', () => {
  it('keeps every public limit in MongoDB, not in one container', async () => {
    const id = '64b000000000000000000001';
    await request(app).post('/api/v1/customer/register').send({});
    await request(app).post('/api/v1/orders/quote').send({});
    await request(app)
      .get(`/api/v1/orders/${id}`)
      .query({ token: 'x'.repeat(32) });
    await request(app).post('/api/v1/newsletter/subscribe').send({});
    await request(app).post('/api/v1/stock-alerts').send({});
    await request(app).post(`/api/v1/gatherings/${id}/registrations`).send({});
    await request(app).post('/api/v1/gift-cards/purchases').send({});
    await request(app).post('/api/v1/orders').send({});

    const names = (await RateLimitHit.find().lean()).map((hit) => hit._id.split(':')[0]);
    expect(names.sort()).toEqual(
      [
        'customer-register',
        'gathering-register',
        'gift-card-purchase',
        'newsletter',
        'order-create',
        'order-link',
        'order-quote',
        'stock-alert',
      ].sort()
    );
  });

  it('allows 20 sign-ups per connection in 15 minutes', async () => {
    const send = () => request(app).post('/api/v1/customer/register').send({});
    expect((await repeat(20, send)).status).toBe(400);
    expect((await send()).status).toBe(429);
  });

  it('allows 30 orders per connection in 15 minutes', async () => {
    const send = () => request(app).post('/api/v1/orders').send({});
    expect((await repeat(30, send)).status).toBe(400);
    expect((await send()).status).toBe(429);
  });

  it('stops guessing codes after 20 misses, without blocking ordinary quotes', async () => {
    const items = [{ itemType: 'book', itemId: bookId, quantity: 1 }];
    const guess = (code: string) =>
      request(app).post('/api/v1/orders/quote').send({ items, couponCode: code });

    const twentieth = await repeat(20, () => guess('NOPE'));
    expect(twentieth.status).toBe(200);
    expect(twentieth.body.couponError).toBeTruthy();
    expect((await guess('NOPE2')).status).toBe(429);

    // A quote with no code still works from the same connection.
    const plain = await request(app).post('/api/v1/orders/quote').send({ items });
    expect(plain.status).toBe(200);
  });
});
