import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { hashPassword } from '../common/utils/passwordHash.js';
import createApp from '../app.js';
import { listenForTests } from './server.js';
import Admin from '../modules/admin-auth/admin.model.js';
import Book from '../modules/books/book.model.js';
import BookOption from '../modules/book-options/bookOption.model.js';
import { DEFAULT_BOOK_OPTIONS } from '../modules/book-options/bookOption.constants.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

const app = await listenForTests(createApp());

const SUPER_ADMIN = { email: 'super-options@test.com', password: 'super-secret-1' };
const REGULAR_ADMIN = { email: 'admin-options@test.com', password: 'admin-secret-1' };
let superAuth: Record<string, string>;
let adminAuth: Record<string, string>;

const login = async ({ email, password }: { email: string; password: string }) => {
  const response = await request(app).post('/api/v1/admin/auth/login').send({ email, password });
  return { Authorization: `Bearer ${response.body.token as string}` };
};

const book = (genre: string, language: string, title = 'A Book') => ({
  title: { en: title },
  description: { en: 'A description' },
  author: 'An Author',
  price: 100,
  genre,
  language,
  isAvailable: true,
});

const slugsOf = (list: { slug: string }[]) => list.map((option) => option.slug);

const createBookViaApi = (genre: string, language: string) =>
  request(app)
    .post('/api/v1/admin/books')
    .set(adminAuth)
    .field('title', JSON.stringify({ en: 'Form Book' }))
    .field('description', JSON.stringify({ en: 'Made in the form' }))
    .field('author', 'Someone')
    .field('price', '250')
    .field('genre', genre)
    .field('language', language);

beforeAll(async () => {
  await startTestDatabase();
  await Admin.create(
    {
      email: SUPER_ADMIN.email,
      passwordHash: await hashPassword(SUPER_ADMIN.password),
      role: 'super_admin',
      isActive: true,
    },
    {
      email: REGULAR_ADMIN.email,
      passwordHash: await hashPassword(REGULAR_ADMIN.password),
      role: 'admin',
      isActive: true,
    }
  );
  superAuth = await login(SUPER_ADMIN);
  adminAuth = await login(REGULAR_ADMIN);
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await Book.deleteMany({});
  await BookOption.deleteMany({});
});

describe('GET /api/v1/book-options', () => {
  it('starts with the lists that used to be fixed, so existing books stay valid', async () => {
    const response = await request(app).get('/api/v1/book-options');

    expect(response.status).toBe(200);
    expect(slugsOf(response.body.genres)).toEqual(DEFAULT_BOOK_OPTIONS.genre.map((o) => o.slug));
    expect(slugsOf(response.body.languages)).toEqual(
      DEFAULT_BOOK_OPTIONS.language.map((o) => o.slug)
    );
    expect(response.body.languages[1]).toEqual({ slug: 'urdu', name: 'Urdu', isActive: true });
    // Written once, not on every read.
    await request(app).get('/api/v1/book-options');
    expect(await BookOption.countDocuments()).toBe(
      DEFAULT_BOOK_OPTIONS.genre.length + DEFAULT_BOOK_OPTIONS.language.length
    );
  });

  it('also keeps any other value a book already has', async () => {
    await Book.collection.insertOne({ ...book('travel', 'kashmiri'), slug: 'old-book' });

    const response = await request(app).get('/api/v1/book-options');

    expect(slugsOf(response.body.genres)).toContain('travel');
    expect(response.body.languages.at(-1)).toMatchObject({ slug: 'kashmiri', name: 'Kashmiri' });
  });

  it('names them in Urdu when asked', async () => {
    const response = await request(app).get('/api/v1/book-options').query({ lang: 'ur' });
    expect(response.body.languages[0].name).toBe('انگریزی');
  });
});

describe('admin genres and languages', () => {
  it('lets a super admin add a language that books can then use', async () => {
    const created = await request(app)
      .post('/api/v1/admin/book-options')
      .set(superAuth)
      .send({ kind: 'language', slug: 'Kashmiri', name: { en: 'Kashmiri', ur: 'کٲشُر' } });

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      kind: 'language',
      slug: 'kashmiri',
      isActive: true,
      bookCount: 0,
      // After the starting list.
      sortOrder: DEFAULT_BOOK_OPTIONS.language.length,
    });
    // Adding one to a fresh database still writes the starting lists.
    const list = await request(app).get('/api/v1/book-options');
    expect(slugsOf(list.body.languages)).toEqual([
      ...DEFAULT_BOOK_OPTIONS.language.map((o) => o.slug),
      'kashmiri',
    ]);

    const made = await createBookViaApi('poetry', 'kashmiri');
    expect(made.status).toBe(201);
    expect(made.body.language).toBe('kashmiri');

    const filtered = await request(app).get('/api/v1/books').query({ language: 'kashmiri' });
    expect(filtered.body.books).toHaveLength(1);
  });

  it('refuses a book with a genre or language not in the lists', async () => {
    const response = await createBookViaApi('cooking', 'klingon');

    expect(response.status).toBe(400);
    expect(response.body.details).toEqual([
      { path: 'genre', msg: 'Genre is invalid' },
      { path: 'language', msg: 'Language is invalid' },
    ]);
    expect(await Book.countDocuments()).toBe(0);
  });

  it('keeps changes to super admins, while any admin can read the lists', async () => {
    const list = await request(app).get('/api/v1/admin/book-options').set(adminAuth);
    expect(list.status).toBe(200);
    expect(list.body.genres.length).toBeGreaterThan(0);

    const add = await request(app)
      .post('/api/v1/admin/book-options')
      .set(adminAuth)
      .send({ kind: 'genre', slug: 'travel', name: { en: 'Travel' } });
    expect(add.status).toBe(403);
  });

  it('refuses a second entry with the same web address', async () => {
    const response = await request(app)
      .post('/api/v1/admin/book-options')
      .set(superAuth)
      .send({ kind: 'genre', slug: 'poetry', name: { en: 'Poems' } });

    expect(response.status).toBe(409);
  });

  it('renames and hides one, keeping its web address, and counts its books', async () => {
    await Book.create(book('poetry', 'urdu'), book('poetry', 'english', 'Another'));
    const list = await request(app).get('/api/v1/admin/book-options').set(superAuth);
    const poetry = list.body.genres.find((o: { slug: string }) => o.slug === 'poetry');
    expect(poetry.bookCount).toBe(2);

    const updated = await request(app)
      .put(`/api/v1/admin/book-options/${poetry._id}`)
      .set(superAuth)
      .send({ slug: 'verse', name: { en: 'Poetry & Verse', ur: 'شاعری' }, isActive: false });

    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      slug: 'poetry',
      name: { en: 'Poetry & Verse' },
      isActive: false,
      bookCount: 2,
    });

    // Hidden: still named for the books that have it, and they can still be saved.
    const publicList = await request(app).get('/api/v1/book-options');
    expect(publicList.body.genres.find((o: { slug: string }) => o.slug === 'poetry')).toEqual({
      slug: 'poetry',
      name: 'Poetry & Verse',
      isActive: false,
    });
    expect((await createBookViaApi('poetry', 'urdu')).status).toBe(201);
  });

  it('deletes one only once no book has it, and never the last of its kind', async () => {
    await Book.create(book('poetry', 'urdu'));
    const list = await request(app).get('/api/v1/admin/book-options').set(superAuth);
    const idOf = (kind: 'genres' | 'languages', slug: string) =>
      list.body[kind].find((o: { slug: string }) => o.slug === slug)._id as string;

    const used = await request(app)
      .delete(`/api/v1/admin/book-options/${idOf('genres', 'poetry')}`)
      .set(superAuth);
    expect(used.status).toBe(409);
    expect(used.body.message).toMatch(/1 book still has this genre/);

    const unused = await request(app)
      .delete(`/api/v1/admin/book-options/${idOf('genres', 'science')}`)
      .set(superAuth);
    expect(unused.status).toBe(200);
    expect(await BookOption.countDocuments({ kind: 'genre', slug: 'science' })).toBe(0);

    // Down to "urdu", which a book has, then try the last one.
    await BookOption.deleteMany({ kind: 'language', slug: { $ne: 'urdu' } });
    await Book.deleteMany({});
    const last = await request(app)
      .delete(`/api/v1/admin/book-options/${idOf('languages', 'urdu')}`)
      .set(superAuth);
    expect(last.status).toBe(409);
    expect(last.body.message).toMatch(/Keep at least one language/);
  });
});
