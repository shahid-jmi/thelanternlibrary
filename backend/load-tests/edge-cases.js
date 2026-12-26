// Bad, oversized and hostile requests. Each must get a clean 4xx: never a
// 5xx, a hang, or an error message that leaks internals.
//
//   BASE_URL=https://<dev-api> k6 run load-tests/edge-cases.js
//
// One pass, one virtual user, about 25 requests. It sends one failed customer
// sign-in, which counts once towards that limit for your connection.
import http from 'k6/http';
import { check } from 'k6';
import { API, BASE_URL, JSON_HEADERS } from './lib/config.js';

export const options = {
  vus: 1,
  iterations: 1,
  thresholds: { checks: ['rate==1'] },
};

const FAKE_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const LEAKS =
  /MongoServerError|MongooseError|CastError|ValidationError:|\bat \S+ \(|node_modules|\/var\/task/;

const json = (body) => (typeof body === 'string' ? body : JSON.stringify(body));

const cases = [
  // Lookups that should simply not be found.
  ['GET', '/books/no-such-book-loadtest', null, [404]],
  ['GET', '/products/no-such-product-loadtest', null, [404]],
  ['GET', '/categories/no-such-category', null, [404]],
  ['GET', '/no-such-route', null, [404]],
  ['GET', '/books/..%2F..%2Fetc%2Fpasswd', null, [400, 404]],

  // Out-of-range or malformed query strings.
  ['GET', '/books?pageSize=1000', null, [400]],
  ['GET', '/books?page=-1', null, [400]],
  ['GET', '/books?sort=DROP', null, [400]],
  ['GET', `/books?search=${'x'.repeat(200)}`, null, [400]],
  ['GET', '/books?lang=fr', null, [400]],
  ['GET', '/catalog/items?items=book:not-an-id', null, [400]],
  ['GET', `/catalog/items?items=${Array(20).fill(`book:${FAKE_ID}`).join(',')}`, null, [400]],
  ['GET', '/reviews?itemType=book&itemId=xyz', null, [400]],
  ['GET', '/reviews?itemType=car&itemId=' + FAKE_ID, null, [400]],

  // Broken and abusive bodies on the cart quote.
  ['POST', '/orders/quote', '{"items": [', [400]],
  ['POST', '/orders/quote', { items: [] }, [400]],
  [
    'POST',
    '/orders/quote',
    { items: [{ itemType: 'book', itemId: FAKE_ID, quantity: 999 }] },
    [400],
  ],
  [
    'POST',
    '/orders/quote',
    { items: [{ itemType: 'book', itemId: { $ne: null }, quantity: 1 }] },
    [400],
  ],
  [
    'POST',
    '/orders/quote',
    {
      items: Array.from({ length: 25 }, () => ({ itemType: 'book', itemId: FAKE_ID, quantity: 1 })),
    },
    [400],
  ],
  ['POST', '/orders/quote', { items: [], junk: 'x'.repeat(1.5 * 1024 * 1024) }, [413]],

  // NoSQL-injection-shaped sign-in. Must be rejected by validation.
  ['POST', '/customer/login', { email: { $gt: '' }, password: { $gt: '' } }, [400]],

  // Signed-in and admin routes without, or with a forged, token.
  ['GET', '/customer/cart', null, [401]],
  ['GET', '/customer/cart', null, [401], { Authorization: 'Bearer not.a.real.token' }],
  [
    'GET',
    '/customer/cart',
    null,
    [401],
    {
      Authorization:
        'Bearer eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWEifQ.',
    },
  ],
  ['GET', '/admin/dashboard', null, [401]],
  ['GET', '/admin/orders', null, [401], { Authorization: 'Bearer not.a.real.token' }],

  // Guest order links with a guessed token.
  ['GET', `/orders/${FAKE_ID}?token=${'a'.repeat(32)}`, null, [401, 403, 404]],
];

export default () => {
  for (const [index, [method, path, body, expected, extraHeaders = {}]] of cases.entries()) {
    const url = `${API}${path}`;
    const params = {
      headers: { ...JSON_HEADERS, ...extraHeaders },
      tags: { name: `${method} ${path.slice(0, 40)}` },
      timeout: '15s',
    };
    const res = http.request(method, url, body === null ? null : json(body), params);
    const label = `${String(index + 1).padStart(2, '0')}. ${method} ${path.length > 60 ? path.slice(0, 60) + '…' : path}`;

    check(res, {
      [`${label} → ${expected.join('/')}`]: (r) => expected.includes(r.status),
      [`${label} → no 5xx`]: (r) => r.status > 0 && r.status < 500,
      [`${label} → leaks nothing`]: (r) => !LEAKS.test(r.body || ''),
    });

    if (!expected.includes(res.status)) {
      console.warn(
        `${label}: expected ${expected.join('/')}, got ${res.status}: ${String(res.body).slice(0, 200)}`
      );
    }
  }

  const health = http.get(`${BASE_URL}/health`);
  check(health, { 'still healthy afterwards': (r) => r.status === 200 });
};
