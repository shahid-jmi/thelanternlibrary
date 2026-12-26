import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import { resetExchangeRatesCacheForTests } from '../modules/currency/currency.service.js';
import ExchangeRates from '../modules/currency/exchangeRates.model.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());

const UPDATED_UNIX = 1_766_620_801; // 2025-12-25T00:00:01Z

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const providerBody = (rates: Record<string, unknown>) => ({
  result: 'success',
  base_code: 'INR',
  time_last_update_unix: UPDATED_UNIX,
  rates: { INR: 1, ...rates },
});

const mockFetch = (respond: () => Response) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => respond());

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  resetExchangeRatesCacheForTests();
  await clearTestDatabase();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/v1/currency/rates', () => {
  it('returns the display currencies only, in order, and stores them', async () => {
    const fetchMock = mockFetch(() =>
      jsonResponse(providerBody({ JPY: 1.8, EUR: 0.0101, USD: 0.0117, GBP: 'bad' }))
    );

    const response = await request(app).get('/api/v1/currency/rates');

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=3600');
    expect(response.body).toEqual({
      base: 'INR',
      updatedAt: new Date(UPDATED_UNIX * 1000).toISOString(),
      rates: { USD: 0.0117, EUR: 0.0101 },
    });
    expect(Object.keys(response.body.rates)).toEqual(['USD', 'EUR']);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const stored = await ExchangeRates.findById('inr').lean().exec();
    expect(stored?.rates).toMatchObject({ USD: 0.0117, JPY: 1.8 });
  });

  it('serves stored rates without calling the provider while they are fresh', async () => {
    await ExchangeRates.create({
      _id: 'inr',
      rates: { USD: 0.012 },
      updatedAt: new Date(),
      fetchedAt: new Date(),
    });
    const fetchMock = mockFetch(() => jsonResponse(providerBody({ USD: 0.5 })));

    const response = await request(app).get('/api/v1/currency/rates');

    expect(response.body.rates).toEqual({ USD: 0.012 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refreshes stored rates once they are older than 12 hours', async () => {
    const old = new Date(Date.now() - 13 * 60 * 60 * 1000);
    await ExchangeRates.create({
      _id: 'inr',
      rates: { USD: 0.012 },
      updatedAt: old,
      fetchedAt: old,
    });
    mockFetch(() => jsonResponse(providerBody({ USD: 0.0118 })));

    const response = await request(app).get('/api/v1/currency/rates');

    expect(response.body.rates).toEqual({ USD: 0.0118 });
  });

  it('falls back to stale rates when the provider fails', async () => {
    const old = new Date(Date.now() - 48 * 60 * 60 * 1000);
    await ExchangeRates.create({
      _id: 'inr',
      rates: { GBP: 0.0093 },
      updatedAt: old,
      fetchedAt: old,
    });
    mockFetch(() => jsonResponse({ result: 'error' }, 500));

    const response = await request(app).get('/api/v1/currency/rates');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      base: 'INR',
      updatedAt: old.toISOString(),
      rates: { GBP: 0.0093 },
    });
  });

  it('returns empty rates when there are none and the provider is down', async () => {
    mockFetch(() => {
      throw new Error('network down');
    });

    const response = await request(app).get('/api/v1/currency/rates');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ base: 'INR', updatedAt: null, rates: {} });
  });

  it('keeps one container from asking the provider again within the hour', async () => {
    const fetchMock = mockFetch(() => jsonResponse(providerBody({ USD: 0.0117 })));

    await request(app).get('/api/v1/currency/rates');
    await ExchangeRates.deleteMany({});
    const response = await request(app).get('/api/v1/currency/rates');

    expect(response.body.rates).toEqual({ USD: 0.0117 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
