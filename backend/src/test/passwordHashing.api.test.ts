import crypto from 'node:crypto';
import type { Model } from 'mongoose';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import createApp from '../app.js';
import logger from '../common/utils/logger.js';
import { hashPassword } from '../common/utils/passwordHash.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Customer from '../modules/customers/customer.model.js';
import { hashOneTimeToken } from '../modules/customers/customer.tokens.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './db.js';
import { listenForTests } from './server.js';

const app = await listenForTests(createApp());

// bcryptjs, cost 10, of 'legacy-pass-1': what accounts made before Argon2 hold.
const LEGACY_PASSWORD = 'legacy-pass-1';
const LEGACY_BCRYPT = '$2a$10$kvufQLS88lYKRSZQqd.Q3O76SxKVLpuHFrDQefz3/UYWAe46Uis8K';
const CURRENT_ARGON2 = /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/;
const EMAIL = 'someone@test.com';

interface Account {
  label: string;
  model: Model<never>;
  create: (passwordHash: string) => Promise<unknown>;
  loginPath: string;
  sessionCheckPath: string;
  changePath: string;
  resetPath: string;
  // Puts a reset token on the account; returns the raw token for the link.
  armReset: () => Promise<string>;
}

const accounts: Account[] = [
  {
    label: 'admin',
    model: Admin as unknown as Model<never>,
    create: (passwordHash) =>
      Admin.create({ email: EMAIL, passwordHash, role: 'super_admin', isActive: true }),
    loginPath: '/api/v1/admin/auth/login',
    sessionCheckPath: '/api/v1/admin/admins',
    changePath: '/api/v1/admin/auth/change-password',
    resetPath: '/api/v1/admin/auth/reset-password',
    armReset: async () => {
      const raw = crypto.randomBytes(32).toString('hex');
      await Admin.updateOne(
        { email: EMAIL },
        {
          passwordResetTokenHash: crypto.createHash('sha256').update(raw).digest('hex'),
          passwordResetExpiresAt: new Date(Date.now() + 60_000),
        }
      );
      return raw;
    },
  },
  {
    label: 'customer',
    model: Customer as unknown as Model<never>,
    create: (passwordHash) =>
      Customer.create({ email: EMAIL, name: 'Someone', passwordHash, emailVerifiedAt: new Date() }),
    loginPath: '/api/v1/customer/login',
    sessionCheckPath: '/api/v1/customer/me',
    changePath: '/api/v1/customer/change-password',
    resetPath: '/api/v1/customer/reset-password',
    armReset: async () => {
      await Customer.updateOne(
        { email: EMAIL },
        {
          passwordResetTokenHash: hashOneTimeToken('reset-me'),
          passwordResetExpiresAt: new Date(Date.now() + 60_000),
        }
      );
      return 'reset-me';
    },
  },
];

beforeAll(startTestDatabase);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(accounts)('$label passwords', (account) => {
  const stored = async () =>
    (await account.model.findOne({ email: EMAIL }).lean().exec()) as unknown as {
      passwordHash: string;
      tokenVersion: number;
      passwordChangedAt?: Date;
    };

  const login = (password: string) =>
    request(app).post(account.loginPath).send({ email: EMAIL, password });

  const sessionWorks = async (token: string) =>
    (await request(app).get(account.sessionCheckPath).set('Authorization', `Bearer ${token}`))
      .status === 200;

  // The next updateOne on the model fails, as a database hiccup would.
  const failNextUpdate = () =>
    vi.spyOn(account.model, 'updateOne').mockImplementationOnce((() => ({
      exec: () => Promise.reject(new Error('database went away')),
    })) as never);

  it('signs up / is created with an Argon2id hash', async () => {
    await account.create(await hashPassword('fresh-pass-1'));
    expect((await stored()).passwordHash).toMatch(CURRENT_ARGON2);
    expect((await login('fresh-pass-1')).status).toBe(200);
  });

  it('lets an old bcrypt account sign in, upgrades it, and changes nothing else', async () => {
    await account.create(LEGACY_BCRYPT);
    const before = await stored();

    const first = await login(LEGACY_PASSWORD);
    expect(first.status).toBe(200);

    const after = await stored();
    expect(after.passwordHash).toMatch(CURRENT_ARGON2);
    expect(after.tokenVersion).toBe(before.tokenVersion);
    expect(after.passwordChangedAt).toEqual(before.passwordChangedAt);
    // The session from that sign-in, and the upgrade didn't log it out.
    expect(await sessionWorks(first.body.token)).toBe(true);

    const second = await login(LEGACY_PASSWORD);
    expect(second.status).toBe(200);
    expect((await stored()).passwordHash).toBe(after.passwordHash);
    expect(await sessionWorks(first.body.token)).toBe(true);
  });

  it('rejects a wrong password and leaves the bcrypt hash alone', async () => {
    await account.create(LEGACY_BCRYPT);
    expect((await login('not-the-password')).status).toBe(401);
    expect((await stored()).passwordHash).toBe(LEGACY_BCRYPT);
  });

  it('still signs in when the upgrade fails, and logs it without the hash or password', async () => {
    await account.create(LEGACY_BCRYPT);
    const warn = vi.spyOn(logger, 'warn');
    failNextUpdate();

    const response = await login(LEGACY_PASSWORD);
    expect(response.status).toBe(200);
    expect((await stored()).passwordHash).toBe(LEGACY_BCRYPT);

    expect(warn).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(warn.mock.calls[0]);
    expect(logged).toContain('Password rehash failed');
    expect(logged).not.toContain(LEGACY_PASSWORD);
    expect(logged).not.toContain(LEGACY_BCRYPT);
    expect(logged).not.toContain('$argon2id$');

    // The next sign-in tries again and succeeds.
    expect((await login(LEGACY_PASSWORD)).status).toBe(200);
    expect((await stored()).passwordHash).toMatch(CURRENT_ARGON2);
  });

  it("doesn't overwrite a password changed between the check and the upgrade", async () => {
    await account.create(LEGACY_BCRYPT);
    const changedMeanwhile = await hashPassword('changed-pass-1');
    const realUpdateOne = account.model.updateOne.bind(account.model);
    vi.spyOn(account.model, 'updateOne').mockImplementationOnce(((
      filter: object,
      update: object
    ) => ({
      exec: async () => {
        await account.model.collection.updateOne(
          { email: EMAIL },
          { $set: { passwordHash: changedMeanwhile } }
        );
        return realUpdateOne(filter, update).exec();
      },
    })) as never);

    expect((await login(LEGACY_PASSWORD)).status).toBe(200);
    expect((await stored()).passwordHash).toBe(changedMeanwhile);
  });

  it('changes the password of an old bcrypt account to an Argon2id one', async () => {
    await account.create(LEGACY_BCRYPT);
    // Upgrade on this sign-in fails, so the change below starts from bcrypt.
    failNextUpdate();
    const { body } = await login(LEGACY_PASSWORD);
    expect((await stored()).passwordHash).toBe(LEGACY_BCRYPT);

    const changed = await request(app)
      .post(account.changePath)
      .set('Authorization', `Bearer ${body.token}`)
      .send({ currentPassword: LEGACY_PASSWORD, newPassword: 'changed-pass-1' });
    expect(changed.status).toBe(200);
    expect((await stored()).passwordHash).toMatch(CURRENT_ARGON2);

    expect((await login(LEGACY_PASSWORD)).status).toBe(401);
    expect((await login('changed-pass-1')).status).toBe(200);
  });

  it('resets the password to an Argon2id one', async () => {
    await account.create(LEGACY_BCRYPT);
    const token = await account.armReset();

    const reset = await request(app)
      .post(account.resetPath)
      .send({ token, newPassword: 'reset-pass-1' });
    expect(reset.status).toBe(200);
    expect((await stored()).passwordHash).toMatch(CURRENT_ARGON2);

    expect((await login(LEGACY_PASSWORD)).status).toBe(401);
    expect((await login('reset-pass-1')).status).toBe(200);
  });

  it('refuses a new password over 128 characters, but signs in with a longer old one', async () => {
    const long = 'x'.repeat(129);
    await account.create(await hashPassword(long));
    const { status, body } = await login(long);
    expect(status).toBe(200);

    const tooLong = await request(app)
      .post(account.changePath)
      .set('Authorization', `Bearer ${body.token}`)
      .send({ currentPassword: long, newPassword: 'y'.repeat(129) });
    expect(tooLong.status).toBe(400);

    const justRight = await request(app)
      .post(account.changePath)
      .set('Authorization', `Bearer ${body.token}`)
      .send({ currentPassword: long, newPassword: 'y'.repeat(128) });
    expect(justRight.status).toBe(200);
  });
});
