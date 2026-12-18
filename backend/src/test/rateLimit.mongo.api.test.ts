import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import type { Options } from 'express-rate-limit';
import { MongoRateLimitStore } from '../common/rateLimit/mongoStore.js';
import { createSharedRateLimiter } from '../common/rateLimit/createRateLimiter.js';
import RateLimitHit from '../common/rateLimit/rateLimitHit.model.js';
import { listenForTests } from './server.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './db.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const storeWithWindow = (windowMs: number, name = 'test') => {
  const store = new MongoRateLimitStore(name);
  store.init({ windowMs } as Options);
  return store;
};

beforeAll(async () => {
  await startTestDatabase();
  await RateLimitHit.init();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
});

describe('MongoDB rate-limit store', () => {
  it('counts hits per key within a window, then starts over', async () => {
    const store = storeWithWindow(150);
    expect((await store.increment('1.2.3.4')).totalHits).toBe(1);
    expect((await store.increment('1.2.3.4')).totalHits).toBe(2);
    expect((await store.increment('5.6.7.8')).totalHits).toBe(1);
    expect((await store.get('1.2.3.4'))?.totalHits).toBe(2);

    await sleep(200);
    expect(await store.get('1.2.3.4')).toBeUndefined();
    expect((await store.increment('1.2.3.4')).totalHits).toBe(1);
  });

  it('never loses a hit when many arrive at once', async () => {
    const store = storeWithWindow(60_000);
    const results = await Promise.all(Array.from({ length: 25 }, () => store.increment('9.9.9.9')));
    expect(results.map((r) => r.totalHits).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 25 }, (_, i) => i + 1)
    );
  });

  it('takes a hit back and resets a key', async () => {
    const store = storeWithWindow(60_000);
    await store.increment('k');
    await store.increment('k');
    await store.decrement('k');
    expect((await store.get('k'))?.totalHits).toBe(1);
    await store.resetKey('k');
    expect(await store.get('k')).toBeUndefined();
  });

  it('keeps separate limiters apart', async () => {
    const login = storeWithWindow(60_000, 'login');
    const orders = storeWithWindow(60_000, 'orders');
    await login.increment('1.1.1.1');
    expect((await orders.increment('1.1.1.1')).totalHits).toBe(1);
  });

  it('expires old windows through a TTL index', async () => {
    const indexes = await RateLimitHit.collection.indexes();
    expect(indexes).toContainEqual(
      expect.objectContaining({ key: { resetTime: 1 }, expireAfterSeconds: 0 })
    );
  });
});

describe('shared rate limiter', () => {
  // Two separate apps with their own limiter instance stand in for two Lambda
  // containers (or two Render instances): they must share one count.
  const container = () => {
    const app = express();
    app.post(
      '/login',
      createSharedRateLimiter('shared-login-test', {
        windowMs: 60_000,
        limit: 3,
        message: { message: 'Too many attempts' },
      }),
      (req, res) => {
        res.status(401).json({ message: 'Invalid credentials' });
      }
    );
    return listenForTests(app);
  };

  it('enforces one limit across every container', async () => {
    const [a, b] = await Promise.all([container(), container()]);

    expect((await request(a).post('/login')).status).toBe(401);
    expect((await request(b).post('/login')).status).toBe(401);
    expect((await request(a).post('/login')).status).toBe(401);

    const blocked = await request(b).post('/login');
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({ message: 'Too many attempts' });
  });
});
