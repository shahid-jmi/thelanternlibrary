// Checks the rate limits actually hold on the deployed API: hammers each
// limited endpoint from your one connection and expects a 429 by the limit.
//
//   BASE_URL=https://<dev-api> k6 run load-tests/rate-limits.js
//   BASE_URL=https://<dev-api> k6 run -e LIMITS=order-create,customer-login,admin-login load-tests/rate-limits.js
//
// Heads-up: afterwards YOUR connection stays blocked on those endpoints for
// 15 minutes (that's the point). admin-login is left out by default so you
// can still sign in to the dev admin; add it with LIMITS when you want it.
// No orders or accounts are created: every request is invalid or wrong.
import http from 'k6/http';
import { check } from 'k6';
import { API, JSON_HEADERS } from './lib/config.js';

export const options = { vus: 1, iterations: 1, thresholds: { checks: ['rate==1'] } };

const LIMITS = {
  // 10 per 15 min. An empty body fails validation, so no order is created,
  // but the limiter runs first and still counts it.
  'order-create': { path: '/orders', limit: 10, body: {} },
  // 10 failed sign-ins per 15 min, counted in MongoDB across all Lambdas.
  'customer-login': {
    path: '/customer/login',
    limit: 10,
    body: { email: 'loadtest-nobody@example.com', password: 'wrong-password' },
  },
  // 5 failed admin sign-ins per 15 min.
  'admin-login': {
    path: '/admin/auth/login',
    limit: 5,
    body: { email: 'loadtest-nobody@example.com', password: 'wrong-password' },
  },
  // 300 quotes per 15 min (per Lambda container, kept in memory).
  'order-quote': { path: '/orders/quote', limit: 300, body: { items: [] } },
};

const selected = (__ENV.LIMITS || 'order-create,customer-login')
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean);

for (const name of selected) {
  if (!LIMITS[name])
    throw new Error(`Unknown limit "${name}". Use: ${Object.keys(LIMITS).join(', ')}`);
}

export default () => {
  for (const name of selected) {
    const { path, limit, body } = LIMITS[name];
    let firstBlockedAt = 0;
    let serverErrors = 0;

    // A little past the limit, in case earlier runs or other testers used some.
    for (let attempt = 1; attempt <= limit + 3; attempt += 1) {
      const res = http.post(`${API}${path}`, JSON.stringify(body), {
        headers: JSON_HEADERS,
        tags: { name },
      });
      if (res.status >= 500) serverErrors += 1;
      if (res.status === 429) {
        firstBlockedAt = attempt;
        check(res, {
          [`${name}: 429 sends RateLimit headers`]: (r) =>
            Boolean(
              r.headers['Ratelimit'] || r.headers['Ratelimit-Limit'] || r.headers['Retry-After']
            ),
        });
        break;
      }
    }

    console.log(
      firstBlockedAt
        ? `${name}: blocked at request ${firstBlockedAt} (limit ${limit})`
        : `${name}: never blocked after ${limit + 3} requests`
    );

    check(null, {
      [`${name}: blocked by request ${limit + 1}`]: () =>
        firstBlockedAt > 0 && firstBlockedAt <= limit + 1,
      [`${name}: no 5xx on the way`]: () => serverErrors === 0,
    });
  }
};
