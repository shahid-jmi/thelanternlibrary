import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import StoreSettings, { DEFAULT_SETTINGS } from '../modules/settings/settings.model.js';
import { DEFAULT_CONTACT_EMAIL, contactEmailOf } from '../common/constants/contact.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await StoreSettings.deleteMany({});
});

describe('the contact email', () => {
  it('is the built-in default until one is saved', async () => {
    const response = await request(app).get('/api/v1/settings');
    expect(response.body.contact.email).toBe(DEFAULT_CONTACT_EMAIL);
    expect(contactEmailOf({ email: '  ' })).toBe(DEFAULT_CONTACT_EMAIL);
  });

  it('is the one saved in admin Settings once there is one', async () => {
    await StoreSettings.findOneAndUpdate(
      { key: 'store' },
      { ...DEFAULT_SETTINGS, store: { ...DEFAULT_SETTINGS.store, email: 'shop@test.com' } },
      { upsert: true }
    );
    const response = await request(app).get('/api/v1/settings');
    expect(response.body.contact.email).toBe('shop@test.com');
  });
});
