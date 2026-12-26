import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Multipart forms (photos plus text): the text side is bounded too.
const app = await listenForTests(createApp());
const ADMIN = { email: 'uploads@test.com', password: 'uploads-secret-1' };
let auth: Record<string, string>;

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
    role: 'admin',
    isActive: true,
  });
  const login = await request(app).post('/api/v1/admin/auth/login').send(ADMIN);
  auth = { Authorization: `Bearer ${login.body.token as string}` };
});

afterAll(async () => {
  await stopTestDatabase();
});

const withFields = (path: string, count: number) => {
  const req = request(app).post(path).set(auth);
  for (let index = 0; index < count; index += 1) req.field(`extra${index}`, 'x');
  return req;
};

describe('multipart form limits', () => {
  it.each(['/api/v1/admin/books', '/api/v1/admin/gallery'])(
    'refuses hundreds of fields on %s',
    async (path) => {
      const response = await withFields(path, 500);
      expect(response.status).toBe(400);
      expect(response.body.message).toBe('The form sent too many fields');
    }
  );

  it('refuses one oversized text field', async () => {
    const response = await request(app)
      .post('/api/v1/admin/books')
      .set(auth)
      .field('author', 'a'.repeat(200 * 1024));
    expect(response.status).toBe(400);
    expect(response.body.message).toBe('author is too long');
  });

  it('still accepts an ordinary book form', async () => {
    const response = await request(app)
      .post('/api/v1/admin/books')
      .set(auth)
      .field('title', JSON.stringify({ en: 'The Alchemist' }))
      .field('description', JSON.stringify({ en: 'A shepherd boy.' }))
      .field('author', 'Paulo Coelho')
      .field('price', '350')
      .field('genre', 'fiction')
      .field('language', 'english');
    expect(response.status).toBe(201);
  });
});
