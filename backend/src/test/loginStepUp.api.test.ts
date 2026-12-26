import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

// The codes that would be emailed, by address.
const sent = vi.hoisted(() => [] as Array<{ to: string; code: string; kind: string }>);
vi.mock('../modules/customers/customer.emails.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sendVerificationCodeEmail: vi.fn(async (to: string, code: string) => {
    sent.push({ to, code, kind: 'verify' });
  }),
  sendSignInCodeEmail: vi.fn(async (to: string, code: string) => {
    sent.push({ to, code, kind: 'sign-in' });
  }),
  sendCustomerPasswordResetEmail: vi.fn(async (to: string) => {
    sent.push({ to, code: '', kind: 'reset' });
  }),
}));

import createApp from '../app.js';
import { listenForTests } from './server.js';
import { signUpConfirmed } from './customerSession.js';
import RateLimitHit from '../common/rateLimit/rateLimitHit.model.js';
import OneTimeCode from '../common/oneTimeCodes/oneTimeCode.model.js';
import { drainBackgroundTasks } from '../common/utils/backgroundTasks.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Many failed sign-ins for one account (from anywhere) bring in an emailed
// code. The answer is the same whether the password was right; only the
// right password sends the code. Nothing is locked.
const app = await listenForTests(createApp());
const READER = { email: 'reader@stepup.test', password: 'reader-pass-1', name: 'Reader' };

const login = (password: string, email = READER.email) =>
  request(app).post('/api/v1/customer/login').send({ email, password });
const failTenTimes = async (email = READER.email) => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    expect((await login('wrong-password', email)).status).toBe(401);
  }
};

beforeAll(async () => {
  await startTestDatabase();
  await signUpConfirmed(app, READER);
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Promise.all([RateLimitHit.deleteMany({}), OneTimeCode.deleteMany({})]);
  sent.length = 0;
});

describe('customer sign-in after many failures', () => {
  it('signs in normally below the threshold', async () => {
    for (let attempt = 0; attempt < 9; attempt += 1) await login('wrong-password');
    expect((await login(READER.password)).body.token).toBeTruthy();
  });

  it('answers right and wrong passwords the same, emailing only for the right one', async () => {
    await failTenTimes();

    const wrong = await login('still-wrong');
    const right = await login(READER.password);
    expect(wrong.status).toBe(200);
    expect(right.status).toBe(200);
    expect(wrong.body).toEqual({ status: 'verify_email', email: READER.email });
    expect(right.body).toEqual(wrong.body);

    await drainBackgroundTasks();
    expect(sent).toEqual([{ to: READER.email, code: expect.any(String), kind: 'sign-in' }]);
  });

  it('gives an unknown email the same answer', async () => {
    await failTenTimes('nobody@stepup.test');
    const response = await login('anything', 'nobody@stepup.test');
    expect(response.body).toEqual({ status: 'verify_email', email: 'nobody@stepup.test' });
  });

  it('lets the owner in with the emailed code, then starts the count over', async () => {
    await failTenTimes();
    await login(READER.password);
    await drainBackgroundTasks();
    const code = sent.find((mail) => mail.kind === 'sign-in')!.code;

    const verified = await request(app)
      .post('/api/v1/customer/verify-code')
      .send({ email: READER.email, code });
    expect(verified.status).toBe(200);
    expect(verified.body.token).toBeTruthy();

    expect((await login(READER.password)).body.token).toBeTruthy();
  });

  it('only resends a sign-in code once the right password started one', async () => {
    await failTenTimes();
    await login('wrong-again');
    await request(app).post('/api/v1/customer/resend-code').send({ email: READER.email });
    await drainBackgroundTasks();
    expect(sent).toEqual([]);
  });

  it('never locks the account: the code still arrives after many more failures', async () => {
    await failTenTimes();
    // Past the threshold a wrong password gets "code required", not 401.
    for (let attempt = 0; attempt < 20; attempt += 1) {
      expect((await login('wrong-password')).body.status).toBe('verify_email');
    }
    await login(READER.password);
    await drainBackgroundTasks();
    expect(sent.some((mail) => mail.kind === 'sign-in')).toBe(true);
  });
});

describe('password-reset emails', () => {
  it('sends at most five an hour to one account, however many times it is asked', async () => {
    for (let attempt = 0; attempt < 7; attempt += 1) {
      const response = await request(app)
        .post('/api/v1/customer/forgot-password')
        .send({ email: READER.email });
      expect(response.status).toBe(200);
      await drainBackgroundTasks();
    }
    expect(sent.filter((mail) => mail.kind === 'reset')).toHaveLength(5);
  });
});
