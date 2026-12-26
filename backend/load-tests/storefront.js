// Virtual shoppers browsing the storefront API, at a load shape picked by
// PROFILE: smoke | load | stress | spike | soak (default smoke).
//
//   BASE_URL=https://<dev-api> k6 run -e PROFILE=load load-tests/storefront.js
//
// See load-tests/README.md for what each profile does and how to read results.
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter } from 'k6/metrics';
import { API, CUSTOMER_EMAIL, JSON_HEADERS } from './lib/config.js';
import { discoverCatalog, signIn } from './lib/catalog.js';

const PROFILE = (__ENV.PROFILE || 'smoke').toLowerCase();
const VUS = Number(__ENV.VUS || 50);

const rateLimited = new Counter('rate_limited_429');
const serverErrors = new Counter('server_errors_5xx');

const PROFILES = {
  // Does every request work at all? Run this first.
  smoke: { executor: 'constant-vus', vus: 2, duration: '1m' },
  // An ordinary busy day.
  load: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '2m', target: VUS },
      { duration: '5m', target: VUS },
      { duration: '1m', target: 0 },
    ],
  },
  // Keep climbing until something gives. Watch for where errors or p95 jump.
  stress: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '2m', target: 50 },
      { duration: '3m', target: 50 },
      { duration: '2m', target: 100 },
      { duration: '3m', target: 100 },
      { duration: '2m', target: 200 },
      { duration: '3m', target: 200 },
      { duration: '2m', target: 300 },
      { duration: '3m', target: 300 },
      { duration: '2m', target: 0 },
    ],
  },
  // A sale announcement or an Instagram post going viral: sudden jump, then gone.
  spike: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '1m', target: 5 },
      { duration: '10s', target: Number(__ENV.SPIKE_VUS || 300) },
      { duration: '2m', target: Number(__ENV.SPIKE_VUS || 300) },
      { duration: '10s', target: 5 },
      { duration: '2m', target: 5 },
      { duration: '10s', target: 0 },
    ],
  },
  // Steady traffic for a long time: finds leaks, connection build-up, slow drift.
  soak: {
    executor: 'constant-vus',
    vus: Number(__ENV.VUS || 30),
    duration: __ENV.DURATION || '30m',
  },
};

if (!PROFILES[PROFILE]) {
  throw new Error(`Unknown PROFILE "${PROFILE}". Use one of: ${Object.keys(PROFILES).join(', ')}`);
}

// Under stress we want to see the breaking point, not stop at the first miss.
const strict = PROFILE !== 'stress' && PROFILE !== 'spike';

// How long 95% of requests may take, in ms (P95_MS= to change). The smoke
// test has too few requests for cold starts to average out, so it only
// fails on errors. Every request also carries the network round trip to
// Sydney (~190 ms from India), so judge from where you run.
const DEFAULT_P95 = { smoke: 5000, load: 800, soak: 800, stress: 2000, spike: 2000 };
const p95 = Number(__ENV.P95_MS || DEFAULT_P95[PROFILE]);

const ENDPOINTS = [
  'settings',
  'categories',
  'currency',
  'books list',
  'books search',
  'book detail',
  'book related',
  'products list',
  'product detail',
  'reviews',
  'catalog lookup',
  // Only exercised with a test customer.
  ...(CUSTOMER_EMAIL ? ['cart get', 'cart put'] : []),
];

export const options = {
  scenarios: { shoppers: PROFILES[PROFILE] },
  thresholds: {
    http_req_failed: [strict ? 'rate<0.01' : 'rate<0.05'],
    'http_req_duration{expected_response:true}': [`p(95)<${p95}`],
    checks: ['rate>0.99'],
    // Per-endpoint lines in the summary, so the slow one stands out.
    ...Object.fromEntries(
      ENDPOINTS.map((name) => [`http_req_duration{name:${name}}`, [`p(95)<${p95}`]])
    ),
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export const setup = () => ({ catalog: discoverCatalog(), token: signIn() });

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const chance = (p) => Math.random() < p;
const think = (min, max) => sleep(min + Math.random() * (max - min));

const SORTS = ['newest', 'price_asc', 'price_desc', 'title'];

const get = (url, name, params = {}) => {
  const res = http.get(url, { ...params, tags: { name } });
  track(res, name);
  return res;
};

const track = (res, name) => {
  if (res.status === 429) rateLimited.add(1, { name });
  if (res.status >= 500 || res.status === 0) serverErrors.add(1, { name });
  check(res, { [`${name}: 2xx`]: (r) => r.status >= 200 && r.status < 300 });
};

// The calls every page makes on first load.
const openSite = () => {
  http
    .batch([
      ['GET', `${API}/settings`, null, { tags: { name: 'settings' } }],
      ['GET', `${API}/categories`, null, { tags: { name: 'categories' } }],
      ['GET', `${API}/currency/rates`, null, { tags: { name: 'currency' } }],
    ])
    .forEach((res, i) => track(res, ['settings', 'categories', 'currency'][i]));
};

const browseBooks = (catalog) => {
  const page = chance(0.7) ? 1 : 1 + Math.floor(Math.random() * 3);
  get(`${API}/books?sort=${pick(SORTS)}&page=${page}&pageSize=24`, 'books list');
  think(1, 3);

  if (catalog.searchWords.length && chance(0.3)) {
    get(`${API}/books?search=${encodeURIComponent(pick(catalog.searchWords))}`, 'books search');
    think(1, 2);
  }

  if (!catalog.books.length) return;
  const book = pick(catalog.books);
  get(`${API}/books/${book.slug}`, 'book detail');
  http
    .batch([
      ['GET', `${API}/books/${book.slug}/related`, null, { tags: { name: 'book related' } }],
      [
        'GET',
        `${API}/reviews?itemType=book&itemId=${book.id}`,
        null,
        { tags: { name: 'reviews' } },
      ],
    ])
    .forEach((res, i) => track(res, ['book related', 'reviews'][i]));
  think(2, 5);
};

const browseProducts = (catalog) => {
  const category = catalog.categorySlugs.length && chance(0.5) ? pick(catalog.categorySlugs) : '';
  const filter = category ? `&category=${encodeURIComponent(category)}` : '';
  get(`${API}/products?sort=${pick(SORTS)}&pageSize=24${filter}`, 'products list');
  think(1, 3);

  if (!catalog.products.length) return;
  const product = pick(catalog.products);
  get(`${API}/products/${product.slug}`, 'product detail');
  get(`${API}/reviews?itemType=product&itemId=${product.id}`, 'reviews');
  think(2, 5);
};

// The cart and wishlist pages look up their saved items in one call.
const cartItems = (catalog) => {
  const refs = [
    ...catalog.books.map((b) => ({ itemType: 'book', itemId: b.id })),
    ...catalog.products.map((p) => ({ itemType: 'product', itemId: p.id })),
  ];
  const count = 1 + Math.floor(Math.random() * Math.min(4, refs.length));
  const chosen = [];
  while (chosen.length < count) {
    const ref = pick(refs);
    if (!chosen.some((c) => c.itemId === ref.itemId)) chosen.push(ref);
  }
  return chosen;
};

const lookUpCart = (items) => {
  const param = items.map((i) => `${i.itemType}:${i.itemId}`).join(',');
  get(`${API}/catalog/items?items=${param}`, 'catalog lookup');
};

const signedInCart = (token, items) => {
  const auth = { headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` } };
  get(`${API}/customer/cart`, 'cart get', auth);
  const body = JSON.stringify({ items: items.map((i) => ({ ...i, quantity: 1 })) });
  const res = http.put(`${API}/customer/cart`, body, { ...auth, tags: { name: 'cart put' } });
  track(res, 'cart put');
};

export default ({ catalog, token }) => {
  group('open site', openSite);
  think(1, 2);

  if (chance(0.65)) group('browse books', () => browseBooks(catalog));
  else group('browse products', () => browseProducts(catalog));

  // About a third of shoppers go on to look at their cart.
  if (chance(0.35)) {
    const items = cartItems(catalog);
    group('cart', () => {
      lookUpCart(items);
      if (token && chance(0.5)) signedInCart(token, items);
    });
    think(1, 3);
  }
};
