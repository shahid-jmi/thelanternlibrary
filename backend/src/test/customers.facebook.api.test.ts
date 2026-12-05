import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Customer from '../modules/customers/customer.model.js';
import type { FacebookProfile } from '../modules/customers/facebook.client.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Talking to Facebook needs the network and a real login, so the code
// exchange is replaced: each test says which profile a code resolves to.
const profiles = new Map<string, FacebookProfile>();
vi.mock('../modules/customers/facebook.client.js', () => ({
  exchangeFacebookCode: async (code: string) => profiles.get(code) ?? null,
}));

const app = await listenForTests(createApp());
const REDIRECT = 'http://localhost:5173/account/facebook/callback';

const facebook = (code: string, redirectUri = REDIRECT, intent?: 'signin' | 'signup') =>
  request(app).post('/api/v1/customer/facebook').send({ code, redirectUri, intent });

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  profiles.clear();
  profiles.set('with-email', { facebookId: 'fb-1', name: 'Mehak Shah', email: 'mehak@fb.test' });
  profiles.set('no-email', { facebookId: 'fb-2', name: 'Bilal', email: null });
  await Customer.deleteMany({});
});

describe('POST /api/v1/customer/facebook', () => {
  it('creates an account whose email still needs confirming', async () => {
    const response = await facebook('with-email');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'signed_in', isNewAccount: true });
    expect(response.body.customer).toMatchObject({
      email: 'mehak@fb.test',
      emailVerified: false,
      facebookLinked: true,
      hasPassword: false,
    });

    const again = await facebook('with-email');
    expect(again.body).toMatchObject({ status: 'signed_in', isNewAccount: false });
    expect(await Customer.countDocuments()).toBe(1);
  });

  it('never merges into an existing account by email', async () => {
    await request(app)
      .post('/api/v1/customer/register')
      .send({ email: 'mehak@fb.test', password: 'reader-pass-1', name: 'Mehak' });

    const response = await facebook('with-email');
    expect(response.status).toBe(409);
    expect((await Customer.findOne({}).lean())?.facebookId).toBeNull();
  });

  it('asks for an email when Facebook gives none, then finishes sign-up', async () => {
    const first = await facebook('no-email');
    expect(first.body.status).toBe('needs_email');
    expect(first.body.pendingToken).toBeTruthy();
    expect(await Customer.countDocuments()).toBe(0);

    // The pending token is not a session.
    const notASession = await request(app)
      .get('/api/v1/customer/me')
      .set('Authorization', `Bearer ${first.body.pendingToken}`);
    expect(notASession.status).toBe(401);

    const done = await request(app)
      .post('/api/v1/customer/facebook/complete')
      .send({ pendingToken: first.body.pendingToken, email: 'bilal@example.test' });
    expect(done.status).toBe(200);
    expect(done.body.customer).toMatchObject({ email: 'bilal@example.test', name: 'Bilal' });

    // Next time Facebook signs straight in.
    expect((await facebook('no-email')).body.status).toBe('signed_in');
  });

  it('rejects a forged pending token and a failed code', async () => {
    const forged = await request(app)
      .post('/api/v1/customer/facebook/complete')
      .send({ pendingToken: 'nope', email: 'x@example.test' });
    expect(forged.status).toBe(401);
    expect((await facebook('unknown-code')).status).toBe(401);
  });

  it('only accepts our own callback page as the redirect', async () => {
    expect(
      (await facebook('with-email', 'https://evil.example/account/facebook/callback')).status
    ).toBe(400);
    expect((await facebook('with-email', 'http://localhost:5173/somewhere-else')).status).toBe(400);
  });
});

describe('Facebook from the sign-in page', () => {
  it('asks before creating an account, then creates it with the shared email', async () => {
    const first = await facebook('with-email', REDIRECT, 'signin');
    expect(first.body).toMatchObject({
      status: 'no_account',
      email: 'mehak@fb.test',
      name: 'Mehak Shah',
    });
    expect(first.body.pendingToken).toBeTruthy();
    expect(await Customer.countDocuments()).toBe(0);

    const confirmed = await request(app)
      .post('/api/v1/customer/facebook/complete')
      .send({ pendingToken: first.body.pendingToken });
    expect(confirmed.body).toMatchObject({ status: 'signed_in', isNewAccount: true });
    expect(confirmed.body.customer.email).toBe('mehak@fb.test');
  });

  it('asks for an email on confirmation when Facebook gave none', async () => {
    const first = await facebook('no-email', REDIRECT, 'signin');
    expect(first.body).toMatchObject({ status: 'no_account', email: null });

    const missing = await request(app)
      .post('/api/v1/customer/facebook/complete')
      .send({ pendingToken: first.body.pendingToken });
    expect(missing.status).toBe(400);

    const done = await request(app)
      .post('/api/v1/customer/facebook/complete')
      .send({ pendingToken: first.body.pendingToken, email: 'bilal@example.test' });
    expect(done.body.customer.email).toBe('bilal@example.test');
  });

  it('signs a known Facebook account straight in', async () => {
    await facebook('with-email');
    const again = await facebook('with-email', REDIRECT, 'signin');
    expect(again.body).toMatchObject({ status: 'signed_in', isNewAccount: false });
  });
});

describe('POST /api/v1/customer/facebook/connect', () => {
  it('connects Facebook to a signed-in account so it can sign in later', async () => {
    const registered = await request(app)
      .post('/api/v1/customer/register')
      .send({ email: 'mehak@fb.test', password: 'reader-pass-1', name: 'Mehak' });

    const connected = await request(app)
      .post('/api/v1/customer/facebook/connect')
      .set('Authorization', `Bearer ${registered.body.token}`)
      .send({ code: 'with-email', redirectUri: REDIRECT });
    expect(connected.status).toBe(200);
    expect(connected.body.facebookLinked).toBe(true);

    const signIn = await facebook('with-email');
    expect(signIn.body).toMatchObject({ status: 'signed_in', isNewAccount: false });
    expect(signIn.body.customer.email).toBe('mehak@fb.test');
  });

  it('refuses a Facebook account already connected elsewhere', async () => {
    await facebook('with-email');
    const other = await request(app)
      .post('/api/v1/customer/register')
      .send({ email: 'other@example.test', password: 'reader-pass-1', name: 'Other' });

    const response = await request(app)
      .post('/api/v1/customer/facebook/connect')
      .set('Authorization', `Bearer ${other.body.token}`)
      .send({ code: 'with-email', redirectUri: REDIRECT });
    expect(response.status).toBe(409);
  });
});
