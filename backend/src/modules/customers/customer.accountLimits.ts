import crypto from 'node:crypto';
import type { Options } from 'express-rate-limit';
import { MongoRateLimitStore } from '../../common/rateLimit/mongoStore.js';

// Per-account counters (not per connection). Failed customer sign-ins (not per connection), in MongoDB so
// every Lambda container counts together. Past the limit the account asks for
// an emailed code as well (customer.service.ts login); it is never locked.
export const LOGIN_STEP_UP_AFTER = 10;
const WINDOW_MS = 60 * 60 * 1000;

const store = new MongoRateLimitStore('customer-login-account');
store.init({ windowMs: WINDOW_MS } as Options);

// Counted by a hash of the email, so the counter table holds no addresses.
const keyFor = (email: string) =>
  crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');

export const loginFailures = {
  record: async (email: string): Promise<void> => {
    await store.increment(keyFor(email));
  },
  overLimit: async (email: string): Promise<boolean> =>
    ((await store.get(keyFor(email)))?.totalHits ?? 0) >= LOGIN_STEP_UP_AFTER,
  clear: (email: string): Promise<void> => store.resetKey(keyFor(email)),
};

// Password-reset emails per account (any connection), an hour at a time.
export const MAX_RESET_EMAILS_PER_HOUR = 5;
const resetStore = new MongoRateLimitStore('customer-reset-email');
resetStore.init({ windowMs: WINDOW_MS } as Options);

export const resetEmails = {
  /** Counts this one and says whether it may go out. */
  allow: async (email: string): Promise<boolean> =>
    (await resetStore.increment(keyFor(email))).totalHits <= MAX_RESET_EMAILS_PER_HOUR,
};
