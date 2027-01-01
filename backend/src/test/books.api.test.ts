import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import { Types } from 'mongoose';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book from '../modules/books/book.model.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());

const REGULAR_ADMIN = { email: 'admin@test.com', password: 'admin-secret-1' };

let adminToken = '';

const seedBooks = () =>
  Book.create(
    {
      title: { en: 'The Alchemist', ur: 'کیمیا گر' },
      description: { en: 'A story about a shepherd boy.', ur: 'ایک چرواہے لڑکے کی کہانی۔' },
      author: 'Paulo Coelho',
      price: 15.99,
      genre: 'fiction',
      coverImage: { url: 'https://covers.test.example.com/a.webp', key: null },
      isAvailable: true,
      isFeatured: true,
      language: 'english',
    },
    {
      title: { en: 'Islamic History' },
      description: { en: 'A comprehensive history.' },
      author: 'Akbar Shah Najibabadi',
      price: 25.5,
      genre: 'history',
      coverImage: { url: 'https://covers.test.example.com/b.webp', key: null },
      isAvailable: false,
      language: 'urdu',
    }
  );

beforeAll(async () => {
  await startTestDatabase();

  await Admin.create({
    email: REGULAR_ADMIN.email,
    passwordHash: await hashPassword(REGULAR_ADMIN.password),
    role: 'admin',
    isActive: true,
  });

  const response = await request(app).post('/api/v1/admin/auth/login').send(REGULAR_ADMIN);
  adminToken = response.body.token as string;
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  // Keep the admin account; only reset book data between tests.
  await Book.deleteMany({});
});

describe('GET /api/books', () => {
  it('supports the unversioned API alias for books', async () => {
    await seedBooks();

    const response = await request(app).get('/api/books');

    expect(response.status).toBe(200);
    expect(response.body.books).toHaveLength(2);
  });
});

describe('GET /api/v1/books', () => {
  it('returns all books with localized string titles', async () => {
    await seedBooks();

    const response = await request(app).get('/api/v1/books');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ total: 2, page: 1, pageSize: 24 });
    expect(response.body.books).toHaveLength(2);
    expect(typeof response.body.books[0].title).toBe('string');
  });

  it('localizes to Urdu with English fallback', async () => {
    await seedBooks();

    const response = await request(app).get('/api/v1/books').query({ lang: 'ur' });

    expect(response.status).toBe(200);
    const titles = response.body.books.map((book: { title: string }) => book.title);
    expect(titles).toContain('کیمیا گر');
    expect(titles).toContain('Islamic History');
  });

  it('filters by genre and availability', async () => {
    await seedBooks();

    const byGenre = await request(app).get('/api/v1/books').query({ genre: 'fiction' });
    expect(byGenre.body.books).toHaveLength(1);
    expect(byGenre.body.books[0].author).toBe('Paulo Coelho');

    const available = await request(app).get('/api/v1/books').query({ available: 'true' });
    expect(available.body.books).toHaveLength(1);
    expect(available.body.books[0].isAvailable).toBe(true);
  });

  it('filters by featured', async () => {
    await seedBooks();

    const response = await request(app).get('/api/v1/books').query({ featured: 'true' });

    expect(response.status).toBe(200);
    expect(response.body.books).toHaveLength(1);
    expect(response.body.books[0].author).toBe('Paulo Coelho');
  });

  it('searches titles in either language and the author', async () => {
    await seedBooks();

    const byTitle = await request(app).get('/api/v1/books').query({ search: 'alchem' });
    expect(byTitle.body.books.map((b: { author: string }) => b.author)).toEqual(['Paulo Coelho']);

    const byUrduTitle = await request(app).get('/api/v1/books').query({ search: 'کیمیا' });
    expect(byUrduTitle.body.total).toBe(1);

    const byAuthor = await request(app).get('/api/v1/books').query({ search: 'najibabadi' });
    expect(byAuthor.body.books.map((b: { author: string }) => b.author)).toEqual([
      'Akbar Shah Najibabadi',
    ]);
  });

  it('treats regex characters in a search literally', async () => {
    await seedBooks();

    // Unescaped, ".*" would match every book and "(" would be a server error.
    const wildcard = await request(app).get('/api/v1/books').query({ search: '.*' });
    expect(wildcard.status).toBe(200);
    expect(wildcard.body.total).toBe(0);

    const broken = await request(app).get('/api/v1/books').query({ search: '(' });
    expect(broken.status).toBe(200);
    expect(broken.body.total).toBe(0);
  });

  it('pages newest first without repeating or skipping books', async () => {
    const base = Date.parse('2026-01-01T00:00:00Z');
    const books = await Book.insertMany(
      Array.from({ length: 5 }, (_, index) => ({
        title: { en: `Book ${index + 1}` },
        description: { en: 'A book.' },
        author: 'Someone',
        price: 100,
        genre: 'fiction',
        language: 'english',
      }))
    );
    // Dates written straight to the collection, so Mongoose's own timestamps
    // can't reorder them. Books 2 and 3 share one, to exercise the tie-break.
    for (const [index, created] of books.entries()) {
      await Book.collection.updateOne(
        { _id: created._id },
        { $set: { createdAt: new Date(base + (index === 2 ? 1 : index) * 60_000) } }
      );
    }

    const first = await request(app).get('/api/v1/books').query({ pageSize: 2 });
    const second = await request(app).get('/api/v1/books').query({ pageSize: 2, page: 2 });
    const third = await request(app).get('/api/v1/books').query({ pageSize: 2, page: 3 });

    expect(first.body).toMatchObject({ total: 5, page: 1, pageSize: 2 });
    const titles = [first, second, third].flatMap((r) =>
      r.body.books.map((b: { title: string }) => b.title)
    );
    expect(titles).toHaveLength(5);
    expect(new Set(titles).size).toBe(5);
    expect(titles[0]).toBe('Book 5');
    expect(third.body.books).toHaveLength(1);
  });

  it('rejects an out-of-range page size', async () => {
    const tooBig = await request(app).get('/api/v1/books').query({ pageSize: 61 });
    expect(tooBig.status).toBe(400);

    const zeroPage = await request(app).get('/api/v1/books').query({ page: 0 });
    expect(zeroPage.status).toBe(400);
  });

  it('matches nothing for a genre that is not in the list', async () => {
    await seedBooks();
    const response = await request(app).get('/api/v1/books').query({ genre: 'cooking' });

    expect(response.status).toBe(200);
    expect(response.body.books).toEqual([]);
  });

  it('rejects a malformed genre with details', async () => {
    const response = await request(app).get('/api/v1/books').query({ genre: 'not a genre!' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
    expect(response.body.details[0].msg).toBe('Invalid genre');
  });
});

describe('GET /api/v1/books/:id', () => {
  it('returns a single localized book', async () => {
    const [book] = await seedBooks();

    const response = await request(app).get(`/api/v1/books/${book._id.toString()}`);

    expect(response.status).toBe(200);
    expect(response.body.title).toBe('The Alchemist');
  });

  it('returns 404 for a missing book', async () => {
    const response = await request(app).get(`/api/v1/books/${new Types.ObjectId().toString()}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Book not found');
  });

  it('finds a book by its readable slug, and 404s for an unknown one', async () => {
    await seedBooks();

    const response = await request(app).get('/api/v1/books/the-alchemist');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ slug: 'the-alchemist', author: 'Paulo Coelho' });

    expect((await request(app).get('/api/v1/books/no-such-book')).status).toBe(404);
  });

  it('returns 400 for a malformed address', async () => {
    const response = await request(app).get('/api/v1/books/not%20a%20slug!');

    expect(response.status).toBe(400);
    expect(response.body.details[0].msg).toBe('Invalid book address');
  });
});

describe('PATCH /api/v1/admin/books/:id/featured', () => {
  it('toggles featured', async () => {
    const [book] = await seedBooks();

    const response = await request(app)
      .patch(`/api/v1/admin/books/${book._id.toString()}/featured`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isFeatured: false });

    expect(response.status).toBe(200);
    expect(response.body.isFeatured).toBe(false);
  });

  it('rejects requests without a token', async () => {
    const [book] = await seedBooks();

    const response = await request(app)
      .patch(`/api/v1/admin/books/${book._id.toString()}/featured`)
      .send({ isFeatured: false });

    expect(response.status).toBe(401);
  });

  it('returns 404 for a missing book', async () => {
    const response = await request(app)
      .patch(`/api/v1/admin/books/${new Types.ObjectId().toString()}/featured`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isFeatured: false });

    expect(response.status).toBe(404);
  });
});

describe('POST /api/v1/admin/books/import', () => {
  const header =
    'title_en*,title_ur,author*,description_en*,description_ur,price*,compare_at_price,genre*,language*,stock,featured,available';
  const csv = [
    header,
    '"Rumi, Selected",,Rumi,Poems of love,,"₹350",,poetry,english,4,yes,',
    'The Alchemist,کیمیا گر,Paulo Coelho,A shepherd boy,,400,,fiction,english,,,',
    'Bad Genre Book,,Someone,Desc,,abc,,cooking,english,,maybe,',
    '"Rumi, Selected",,Rumi,Duplicate in file,,350,,poetry,english,,,',
  ].join('\r\n');

  const send = (body: string, dryRun: boolean) =>
    request(app)
      .post('/api/v1/admin/books/import')
      .query(dryRun ? { dryRun: 'true' } : {})
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Content-Type', 'text/csv')
      .send(body);

  it('checks first, then adds only the good rows, skipping duplicates', async () => {
    await seedBooks(); // The Alchemist by Paulo Coelho is already in the catalogue.

    const check = await send(csv, true);
    expect(check.status).toBe(200);
    expect(check.body).toMatchObject({
      dryRun: true,
      total: 4,
      ready: 1,
      duplicates: 2,
      errors: 1,
    });
    const bad = check.body.rows.find((row: { line: number }) => row.line === 4);
    expect(bad.errors.join(' ')).toMatch(/genre must be one of/);
    expect(bad.errors.join(' ')).toMatch(/featured: "maybe" should be yes or no/);
    expect(await Book.countDocuments()).toBe(2);

    const run = await send(csv, false);
    expect(run.body).toMatchObject({ dryRun: false, created: 1 });
    const added = await Book.findOne({ 'title.en': 'Rumi, Selected' }).lean();
    expect(added).toMatchObject({ price: 350, stock: 4, isFeatured: true, isAvailable: true });

    // Running the same file again adds nothing new.
    expect((await send(csv, false)).body.created).toBe(0);
  });

  it('refuses a file without the required columns', async () => {
    const response = await send('title,author\nA,B', true);
    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/Missing columns/);
  });
});
