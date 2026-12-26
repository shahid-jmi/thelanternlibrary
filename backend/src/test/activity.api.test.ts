import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book from '../modules/books/book.model.js';
import AdminActivity from '../modules/activity/activity.model.js';
import { describeActivity } from '../modules/activity/activity.describe.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());
const ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };
let adminToken = '';
const admin = () => ({ Authorization: `Bearer ${adminToken}` });

// Entries are written after the response goes out; wait for them.
const entriesSoon = (count: number) =>
  vi.waitFor(async () => {
    const entries = await AdminActivity.find().sort({ createdAt: 1 }).lean();
    if (entries.length < count) throw new Error('not written yet');
    return entries;
  });

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
    role: 'admin',
    isActive: true,
  });
  adminToken = (await request(app).post('/api/v1/admin/auth/login').send(ADMIN)).body
    .token as string;
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Promise.all([AdminActivity.deleteMany({}), Book.deleteMany({})]);
});

describe('admin activity log', () => {
  it('records who changed a price, from what to what, but not reads or failures', async () => {
    const book = await Book.create({
      title: { en: 'The Alchemist' },
      description: { en: 'A shepherd boy.' },
      author: 'Paulo Coelho',
      price: 400,
      genre: 'fiction',
      language: 'english',
    });
    const id = book._id.toString();

    await request(app).get('/api/v1/admin/books').set(admin());
    // A change that fails validation isn't logged.
    await request(app)
      .patch(`/api/v1/admin/books/${id}/availability`)
      .set(admin())
      .send({ isAvailable: 'maybe' });

    const edited = await request(app)
      .put(`/api/v1/admin/books/${id}`)
      .set(admin())
      .field('title', JSON.stringify({ en: 'The Alchemist' }))
      .field('description', JSON.stringify({ en: 'A shepherd boy.' }))
      .field('author', 'Paulo Coelho')
      .field('price', '350')
      .field('genre', 'fiction')
      .field('language', 'english');
    expect(edited.status).toBe(200);
    await request(app)
      .patch(`/api/v1/admin/books/${id}/availability`)
      .set(admin())
      .send({ isAvailable: false });

    const [edit, availability] = await entriesSoon(2);
    expect(edit).toMatchObject({
      adminEmail: 'admin@test.com',
      entityType: 'book',
      entityId: id,
      entityLabel: 'The Alchemist',
      action: 'Edited book',
      detail: 'Price ₹400 → ₹350',
    });
    expect(availability).toMatchObject({ action: 'Made unavailable: book' });
    expect(await AdminActivity.countDocuments()).toBe(2);

    const list = await request(app)
      .get('/api/v1/admin/activity')
      .query({ entityType: 'book' })
      .set(admin());
    expect(list.body).toMatchObject({ total: 2, admins: ['admin@test.com'] });
    expect(list.body.entries[0].action).toBe('Made unavailable: book');
    expect((await request(app).get('/api/v1/admin/activity')).status).toBe(401);
  });

  it('never records signing in', async () => {
    await request(app).post('/api/v1/admin/auth/login').send(ADMIN);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await AdminActivity.countDocuments()).toBe(0);
  });

  it('refuses a request with no token without reading the database', async () => {
    const findById = vi.spyOn(Book, 'findById');
    try {
      const response = await request(app)
        .put('/api/v1/admin/books/64b000000000000000000001')
        .send({ price: 1 });
      expect(response.status).toBe(401);
      expect(findById).not.toHaveBeenCalled();
    } finally {
      findById.mockRestore();
    }
  });
});

describe('describeActivity', () => {
  it('names order and settings changes', () => {
    expect(
      describeActivity({
        method: 'PATCH',
        path: 'orders/65f0c0ffee00000000000000/status',
        body: { status: 'shipped' },
        before: { label: 'LL-1042' },
      })
    ).toMatchObject({
      entityType: 'order',
      entityLabel: 'LL-1042',
      action: 'Order marked shipped',
    });
    expect(
      describeActivity({ method: 'PUT', path: 'settings', body: {}, before: null })
    ).toMatchObject({ action: 'Settings saved', entityLabel: 'Store settings' });
    expect(
      describeActivity({
        method: 'POST',
        path: 'coupons',
        body: { code: 'EID10' },
        before: null,
      })
    ).toMatchObject({ action: 'Added coupon', entityLabel: 'EID10' });
  });
});
