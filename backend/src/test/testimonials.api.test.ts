import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import { Types } from 'mongoose';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Testimonial from '../modules/testimonials/testimonial.model.js';
import { TESTIMONIALS_PUBLIC_LIMIT } from '../modules/testimonials/testimonial.constants.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());

const ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };
let token = '';

const payload = {
  quote: { en: 'The parcel smelled of old paper.', ur: 'پارسل سے پرانے کاغذ کی خوشبو آئی۔' },
  name: { en: 'Arjun', ur: 'ارجن' },
  city: { en: 'Delhi', ur: 'دہلی' },
  isPublished: true,
};

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
    role: 'admin',
    isActive: true,
  });
  const response = await request(app).post('/api/v1/admin/auth/login').send(ADMIN);
  token = response.body.token as string;
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Testimonial.deleteMany({});
});

describe('GET /api/v1/testimonials', () => {
  it('returns only published notes, newest first, localized', async () => {
    await Testimonial.create({
      ...payload,
      name: { en: 'Old' },
      createdAt: new Date('2026-01-01'),
    });
    await Testimonial.create({ ...payload, name: { en: 'Draft' }, isPublished: false });
    await Testimonial.create({ ...payload, createdAt: new Date('2026-06-01') });

    const response = await request(app).get('/api/v1/testimonials?lang=ur');

    expect(response.status).toBe(200);
    expect(response.body.map((item: { name: string }) => item.name)).toEqual(['ارجن', 'Old']);
    expect(response.body[0]).toMatchObject({ quote: payload.quote.ur, city: 'دہلی' });
  });

  it(`caps the list at ${TESTIMONIALS_PUBLIC_LIMIT}`, async () => {
    await Testimonial.create(
      Array.from({ length: TESTIMONIALS_PUBLIC_LIMIT + 2 }, () => ({ ...payload }))
    );

    const response = await request(app).get('/api/v1/testimonials');

    expect(response.body).toHaveLength(TESTIMONIALS_PUBLIC_LIMIT);
  });

  it('returns a null city when none was given', async () => {
    const { city: _omitted, ...withoutCity } = payload;
    await Testimonial.create(withoutCity);

    const response = await request(app).get('/api/v1/testimonials');

    expect(response.body[0].city).toBeNull();
  });
});

describe('admin testimonials', () => {
  const auth = () => ({ Authorization: `Bearer ${token}` });

  it('requires an admin token', async () => {
    const response = await request(app).get('/api/v1/admin/testimonials');
    expect(response.status).toBe(401);
  });

  it('creates, lists (including drafts), updates and deletes a testimonial', async () => {
    const created = await request(app)
      .post('/api/v1/admin/testimonials')
      .set(auth())
      .send({ ...payload, isPublished: false });
    expect(created.status).toBe(201);
    expect(created.body.isPublished).toBe(false);
    expect(created.body.city.en).toBe('Delhi');

    const listed = await request(app).get('/api/v1/admin/testimonials').set(auth());
    expect(listed.body).toHaveLength(1);

    const { city: _omitted, ...withoutCity } = payload;
    const updated = await request(app)
      .put(`/api/v1/admin/testimonials/${created.body._id}`)
      .set(auth())
      .send({ ...withoutCity, quote: { en: 'Edited quote.' } });
    expect(updated.status).toBe(200);
    expect(updated.body.quote).toEqual({ en: 'Edited quote.' });
    expect(updated.body.isPublished).toBe(true);
    expect(updated.body.city).toBeNull();

    const deleted = await request(app)
      .delete(`/api/v1/admin/testimonials/${created.body._id}`)
      .set(auth());
    expect(deleted.status).toBe(200);
    expect(await Testimonial.countDocuments()).toBe(0);
  });

  it('rejects a missing name, blank quote, or over-long quote', async () => {
    const bodies = [
      { ...payload, name: undefined },
      { ...payload, quote: { en: '   ' } },
      { ...payload, quote: { en: 'x'.repeat(401) } },
    ];
    for (const body of bodies) {
      const response = await request(app).post('/api/v1/admin/testimonials').set(auth()).send(body);
      expect(response.status).toBe(400);
    }
  });

  it('returns 404 when updating or deleting a missing testimonial', async () => {
    const id = new Types.ObjectId().toString();
    const put = await request(app)
      .put(`/api/v1/admin/testimonials/${id}`)
      .set(auth())
      .send(payload);
    const del = await request(app).delete(`/api/v1/admin/testimonials/${id}`).set(auth());
    expect(put.status).toBe(404);
    expect(del.status).toBe(404);
  });
});
