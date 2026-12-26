// Reads what's in the dev catalog once, in setup(), so the virtual shoppers
// open real books and products instead of made-up ids.
import http from 'k6/http';
import { API, CUSTOMER_EMAIL, CUSTOMER_PASSWORD, JSON_HEADERS } from './config.js';

const getJson = (url) => {
  const res = http.get(url, { tags: { name: 'setup' } });
  if (res.status !== 200) {
    throw new Error(`Setup failed: GET ${url} returned ${res.status}. Is BASE_URL right?`);
  }
  return res.json();
};

const wordsFrom = (titles) =>
  titles
    .flatMap((title) => String(title || '').split(/\s+/))
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((word) => word.length >= 4)
    .slice(0, 30);

export const discoverCatalog = () => {
  const books = getJson(`${API}/books?pageSize=60`).books || [];
  const products = getJson(`${API}/products?pageSize=60`).products || [];
  const categories = getJson(`${API}/categories`) || [];

  if (books.length === 0 && products.length === 0) {
    throw new Error('The dev catalog has no books or products to browse.');
  }

  return {
    books: books.map((b) => ({ id: String(b._id), slug: b.slug })),
    products: products.map((p) => ({ id: String(p._id), slug: p.slug })),
    categorySlugs: (Array.isArray(categories) ? categories : []).map((c) => c.slug).filter(Boolean),
    searchWords: wordsFrom(books.map((b) => b.title)),
  };
};

// Signs the test customer in once. Successful sign-ins don't count towards
// the login limit, so one account serves every virtual user.
export const signIn = () => {
  if (!CUSTOMER_EMAIL || !CUSTOMER_PASSWORD) return null;
  const res = http.post(
    `${API}/customer/login`,
    JSON.stringify({ email: CUSTOMER_EMAIL, password: CUSTOMER_PASSWORD }),
    { headers: JSON_HEADERS, tags: { name: 'setup' } }
  );
  const token = res.status === 200 ? res.json('token') : null;
  if (!token) {
    throw new Error(
      `Test customer sign-in failed (${res.status}). Check the account exists on dev and its email is verified.`
    );
  }
  return token;
};
