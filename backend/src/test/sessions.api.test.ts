import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

vi.mock('../common/services/mail.service.js', () => ({
  sendMail: vi.fn(async () => undefined),
  sendPasswordResetEmail: vi.fn(async () => undefined),
}));

import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import { signUpConfirmed } from './customerSession.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Customer from '../modules/customers/customer.model.js';
import { signCustomerToken } from '../modules/customers/customer.tokens.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Signing out ends one session; customer sessions last a week and renew in use.
const app = await listenForTests(createApp());
const CUSTOMER = { email: 'reader@sessions.test', password: 'reader-pass-1', name: 'Reader' };
const ADMIN = { email: 'admin@sessions.test', password: 'admin-secret-1' };

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const customerLogin = async () =>
  (await request(app).post('/api/v1/customer/login').send(CUSTOMER)).body.token as string;
const adminLogin = async () =>
  (await request(app).post('/api/v1/admin/auth/login').send(ADMIN)).body.token as string;

beforeAll(async () => {
  await startTestDatabase();
  await signUpConfirmed(app, CUSTOMER);
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
    role: 'admin',
    isActive: true,
  });
});

afterAll(async () => {
  await stopTestDatabase();
});

describe('customer sign-out', () => {
  it('ends only the session it was sent from', async () => {
    const phone = await customerLogin();
    // A second sign-in a second later, so the two tokens differ.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const laptop = await customerLogin();
    expect(laptop).not.toBe(phone);

    const out = await request(app).post('/api/v1/customer/logout').set(bearer(phone));
    expect(out.status).toBe(200);

    expect((await request(app).get('/api/v1/customer/me').set(bearer(phone))).status).toBe(401);
    expect((await request(app).get('/api/v1/customer/me').set(bearer(laptop))).status).toBe(200);
  });

  it('needs a signed-in session', async () => {
    expect((await request(app).post('/api/v1/customer/logout')).status).toBe(401);
  });
});

describe('customer session length', () => {
  it('lasts seven days', async () => {
    const token = await customerLogin();
    const { iat, exp } = jwt.decode(token) as { iat: number; exp: number };
    expect(exp - iat).toBe(7 * 24 * 60 * 60);
  });

  it('sends a fresh week when the token in use is over a day old', async () => {
    const customer = await Customer.findOne({ email: CUSTOMER.email }).lean();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const old = signCustomerToken({ sub: customer!._id.toString(), tv: customer!.tokenVersion });
    vi.useRealTimers();

    const response = await request(app).get('/api/v1/customer/me').set(bearer(old));
    expect(response.status).toBe(200);
    const renewed = response.headers['x-session-token'] as string;
    expect(renewed).toBeTruthy();
    const { exp } = jwt.decode(renewed) as { exp: number };
    expect(exp * 1000 - Date.now()).toBeGreaterThan(6.9 * 24 * 60 * 60 * 1000);
    expect((await request(app).get('/api/v1/customer/me').set(bearer(renewed))).status).toBe(200);
  });

  it('does not renew a token issued today', async () => {
    const response = await request(app)
      .get('/api/v1/customer/me')
      .set(bearer(await customerLogin()));
    expect(response.headers['x-session-token']).toBeUndefined();
  });

  it('lets the browser read the renewed token across origins', async () => {
    const response = await request(app)
      .get('/api/v1/customer/me')
      .set('Origin', 'http://localhost:5173')
      .set(bearer(await customerLogin()));
    expect(response.headers['access-control-expose-headers']).toContain('X-Session-Token');
  });
});

describe('admin sign-out', () => {
  it('ends only the session it was sent from', async () => {
    const first = await adminLogin();
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const second = await adminLogin();

    expect((await request(app).post('/api/v1/admin/auth/logout').set(bearer(first))).status).toBe(
      200
    );
    expect((await request(app).get('/api/v1/admin/books').set(bearer(first))).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/books').set(bearer(second))).status).toBe(200);
  });
});
