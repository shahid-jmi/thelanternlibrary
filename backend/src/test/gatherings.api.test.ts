import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Gathering from '../modules/gatherings/gathering.model.js';
import GatheringRegistration from '../modules/gatherings/registration.model.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());
const ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };
let token = '';
const auth = () => ({ Authorization: `Bearer ${token}` });

const inDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const gatheringPayload = (overrides: Record<string, unknown> = {}) => ({
  title: { en: 'An evening of Faiz', ur: 'فیض کی ایک شام' },
  venue: { en: 'Rajbagh, Srinagar' },
  description: { en: 'Readings and noon chai.' },
  startsAt: inDays(10).toISOString(),
  capacity: 5,
  isLive: true,
  ...overrides,
});

const guest = (overrides: Record<string, unknown> = {}) => ({
  name: 'Mehak',
  phone: '+91 98765 43210',
  email: 'mehak@example.com',
  seats: 2,
  ...overrides,
});

const createGathering = async (overrides: Record<string, unknown> = {}) => {
  const response = await request(app)
    .post('/api/v1/admin/gatherings')
    .set(auth())
    .send(gatheringPayload(overrides));
  expect(response.status).toBe(201);
  return response.body as { _id: string; isLive: boolean };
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
  await Gathering.deleteMany({});
  await GatheringRegistration.deleteMany({});
});

describe('GET /api/v1/gatherings/live', () => {
  it('returns null when nothing is live', async () => {
    await createGathering({ isLive: false });
    const response = await request(app).get('/api/v1/gatherings/live');
    expect(response.status).toBe(200);
    expect(response.body).toBeNull();
  });

  it('returns the live gathering, localized, with seats left', async () => {
    await createGathering();
    const response = await request(app).get('/api/v1/gatherings/live?lang=ur');
    expect(response.body).toMatchObject({
      title: 'فیض کی ایک شام',
      venue: 'Rajbagh, Srinagar',
      capacity: 5,
      seatsLeft: 5,
      registrationOpen: true,
    });
  });

  it('keeps only one gathering live at a time', async () => {
    const first = await createGathering();
    const second = await createGathering({ title: { en: 'Second' } });

    const list = await request(app).get('/api/v1/admin/gatherings').set(auth());
    const live = list.body.filter((item: { isLive: boolean }) => item.isLive);
    expect(live.map((item: { _id: string }) => item._id)).toEqual([second._id]);

    await request(app)
      .patch(`/api/v1/admin/gatherings/${first._id}/live`)
      .set(auth())
      .send({ isLive: true });
    const response = await request(app).get('/api/v1/gatherings/live');
    expect(response.body._id).toBe(first._id);
  });
});

describe('POST /api/v1/gatherings/:id/registrations', () => {
  it('registers a guest and counts their seats', async () => {
    const gathering = await createGathering();

    const response = await request(app)
      .post(`/api/v1/gatherings/${gathering._id}/registrations`)
      .send(guest());
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ seats: 2 });

    const live = await request(app).get('/api/v1/gatherings/live');
    expect(live.body.seatsLeft).toBe(3);

    const registrations = await request(app)
      .get(`/api/v1/admin/gatherings/${gathering._id}/registrations`)
      .set(auth());
    expect(registrations.body).toHaveLength(1);
    expect(registrations.body[0]).toMatchObject({ name: 'Mehak', seats: 2 });
  });

  it('rejects the same phone number twice, however it is formatted', async () => {
    const gathering = await createGathering();
    const url = `/api/v1/gatherings/${gathering._id}/registrations`;
    await request(app).post(url).send(guest());

    const response = await request(app)
      .post(url)
      .send(guest({ phone: '+919876543210' }));
    expect(response.status).toBe(409);
  });

  it('stops at capacity and closes once full', async () => {
    const gathering = await createGathering({ capacity: 3 });
    const url = `/api/v1/gatherings/${gathering._id}/registrations`;

    expect((await request(app).post(url).send(guest())).status).toBe(201);
    const tooMany = await request(app)
      .post(url)
      .send(guest({ phone: '9000000001', seats: 2 }));
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.message).toBe('Only 1 seat(s) left');

    await request(app)
      .post(url)
      .send(guest({ phone: '9000000002', seats: 1 }));
    const live = await request(app).get('/api/v1/gatherings/live');
    expect(live.body).toMatchObject({ seatsLeft: 0, registrationOpen: false });
  });

  it('refuses offline or past gatherings', async () => {
    const offline = await createGathering({ isLive: false });
    const offlineResponse = await request(app)
      .post(`/api/v1/gatherings/${offline._id}/registrations`)
      .send(guest());
    expect(offlineResponse.status).toBe(404);

    const past = await createGathering({ startsAt: inDays(-1).toISOString() });
    const pastResponse = await request(app)
      .post(`/api/v1/gatherings/${past._id}/registrations`)
      .send(guest());
    expect(pastResponse.status).toBe(409);
  });

  it('validates the guest details', async () => {
    const gathering = await createGathering();
    const url = `/api/v1/gatherings/${gathering._id}/registrations`;
    for (const body of [
      guest({ name: '' }),
      guest({ phone: 'call me' }),
      guest({ seats: 5 }),
      guest({ email: 'not-an-email' }),
    ]) {
      expect((await request(app).post(url).send(body)).status).toBe(400);
    }
  });
});

describe('admin gatherings', () => {
  it('requires a total number of seats', async () => {
    const response = await request(app)
      .post('/api/v1/admin/gatherings')
      .set(auth())
      .send(gatheringPayload({ capacity: null }));
    expect(response.status).toBe(400);
  });

  it('requires an admin token', async () => {
    expect((await request(app).get('/api/v1/admin/gatherings')).status).toBe(401);
  });

  it('updates, removes a guest, and deletes a gathering with its registrations', async () => {
    const gathering = await createGathering();
    await request(app).post(`/api/v1/gatherings/${gathering._id}/registrations`).send(guest());

    const updated = await request(app)
      .put(`/api/v1/admin/gatherings/${gathering._id}`)
      .set(auth())
      .send(gatheringPayload({ capacity: 8, description: undefined, isLive: false }));
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      capacity: 8,
      description: null,
      isLive: false,
      registrationCount: 1,
      seatsTaken: 2,
    });

    const [registration] = (
      await request(app).get(`/api/v1/admin/gatherings/${gathering._id}/registrations`).set(auth())
    ).body;
    const removed = await request(app)
      .delete(`/api/v1/admin/gatherings/${gathering._id}/registrations/${registration._id}`)
      .set(auth());
    expect(removed.status).toBe(200);

    await request(app).delete(`/api/v1/admin/gatherings/${gathering._id}`).set(auth());
    expect(await Gathering.countDocuments()).toBe(0);
    expect(await GatheringRegistration.countDocuments()).toBe(0);
  });
});
