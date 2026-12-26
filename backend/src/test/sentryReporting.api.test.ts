import { createHmac } from 'node:crypto';
import { createServer, type AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type * as SentryNode from '@sentry/node';

// Sentry itself is replaced: these tests check what we hand it.
const sentry = vi.hoisted(() => ({
  exceptions: [] as Array<{ error: unknown; tags: Record<string, string>; contexts: unknown[] }>,
  messages: [] as Array<{ message: string; tags: Record<string, string> }>,
}));
vi.mock('@sentry/node', async (importOriginal) => {
  const original = await importOriginal<typeof SentryNode>();
  let tags: Record<string, string> = {};
  let contexts: unknown[] = [];
  const scope = {
    setTag: (key: string, value: string) => (tags[key] = value),
    setContext: (_name: string, value: unknown) => contexts.push(value),
  };
  return {
    ...original,
    withScope: (callback: (s: typeof scope) => void) => {
      tags = {};
      contexts = [];
      callback(scope);
    },
    captureException: (error: unknown) => {
      sentry.exceptions.push({ error, tags: { ...tags }, contexts: [...contexts] });
    },
    captureMessage: (message: string) => {
      sentry.messages.push({ message, tags: { ...tags } });
    },
    flush: async () => true,
  };
});

import createApp from '../app.js';
import env from '../config/env.js';
import { listenForTests } from './server.js';
import Order from '../modules/orders/order.model.js';
import Alert from '../common/alerts/alert.model.js';
import { raiseAlert, reportError } from '../common/alerts/alerts.js';
import { deliverMail } from '../common/services/mail.service.js';
import { handler as jobsHandler } from '../jobs.js';
import type { JobEvent } from '../modules/jobs/jobs.types.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());
const KEYS = { keyId: 'rzp_test_key', keySecret: 'test_secret', webhookSecret: 'hook_secret' };

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  sentry.exceptions.length = 0;
  sentry.messages.length = 0;
  env.sentryDsn = 'https://public@sentry.example.com/1';
  await Alert.deleteMany({});
});

afterEach(() => {
  env.sentryDsn = undefined;
  env.razorpay = null;
  vi.restoreAllMocks();
});

describe('reporting failures to Sentry', () => {
  it('sends nothing without a DSN', () => {
    env.sentryDsn = undefined;
    reportError(new Error('boom'), 'Something failed', 'job');
    expect(sentry.exceptions).toHaveLength(0);
  });

  it('reports a webhook that could not be handled, and still acknowledges it', async () => {
    env.razorpay = { ...KEYS };
    vi.spyOn(Order, 'findOne').mockImplementation(() => {
      throw new Error('database unavailable');
    });
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1', status: 'captured' } } },
    });
    const response = await request(app)
      .post('/api/v1/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set(
        'X-Razorpay-Signature',
        createHmac('sha256', KEYS.webhookSecret).update(body).digest('hex')
      )
      .send(body);

    expect(response.status).toBe(200);
    expect(sentry.exceptions).toHaveLength(1);
    expect(sentry.exceptions[0]!.tags).toEqual({ area: 'webhook' });
    expect((sentry.exceptions[0]!.error as Error).message).toBe('database unavailable');
  });

  it('reports a failed email without its address or subject', async () => {
    // A port nobody listens on: the connection is refused at once.
    const probe = createServer();
    await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
    const { port } = probe.address() as AddressInfo;
    await new Promise((resolve) => probe.close(resolve));
    const saved = env.smtp;
    env.smtp = { host: '127.0.0.1', port, user: '', password: '', from: 'shop@test.com' };
    try {
      await expect(
        deliverMail({
          to: 'reader@test.com',
          subject: 'Order for Mehak',
          text: 'x',
          html: '<p>x</p>',
        })
      ).rejects.toThrow();
    } finally {
      env.smtp = saved;
    }
    expect(sentry.exceptions).toHaveLength(1);
    expect(sentry.exceptions[0]!.tags).toEqual({ area: 'email' });
    expect(JSON.stringify(sentry.exceptions[0]!.contexts)).not.toMatch(/reader@test|Mehak/);
  });

  it('reports a scheduled job that failed', async () => {
    await expect(jobsHandler({ job: 'no-such-job' } as unknown as JobEvent)).rejects.toThrow(
      'Unknown job'
    );
    expect(sentry.exceptions).toHaveLength(1);
    expect(sentry.exceptions[0]!.tags).toEqual({ area: 'job' });
    expect(JSON.stringify(sentry.exceptions[0]!.contexts)).toContain('no-such-job');
  });

  it('sends each shop alert once', async () => {
    const alert = { key: 'test:1', subject: 'Order LL-1001 needs checking', lines: ['x'] };
    expect(await raiseAlert(alert)).toBe(true);
    expect(await raiseAlert(alert)).toBe(false);
    expect(sentry.messages).toEqual([
      { message: 'Order LL-1001 needs checking', tags: { area: 'alert' } },
    ]);
  });
});
