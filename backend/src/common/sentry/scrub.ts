import { redactUrl } from '../middleware/httpLogger.js';
import { maskGiftCardCodesInText } from '../../modules/gift-cards/giftCard.mask.js';

/**
 * What Sentry must never receive: sign-in tokens, cookies, request bodies
 * (passwords, addresses, payment proofs), private order-link tokens, client
 * IPs and whole gift card codes. Applied to every error and trace before it
 * leaves the server (instrument.ts). Sentry is off until SENTRY_DSN is set.
 */
const FILTERED = '[Filtered]';
const SECRET_HEADERS = [
  'authorization',
  'cookie',
  'set-cookie',
  'x-session-token',
  'x-razorpay-signature',
];

type Scrubbable = {
  request?: {
    url?: string;
    query_string?: unknown;
    headers?: Record<string, string>;
    cookies?: unknown;
    data?: unknown;
    env?: unknown;
  };
  user?: Record<string, unknown>;
  breadcrumbs?: Array<{ data?: Record<string, unknown> }>;
};

const scrubQuery = (query: unknown): unknown => {
  if (typeof query === 'string') return redactUrl(`?${query}`).slice(1);
  if (Array.isArray(query)) {
    return query.map((pair) =>
      Array.isArray(pair) && pair[0] === 'token' ? [pair[0], '[REDACTED]'] : pair
    );
  }
  if (query && typeof query === 'object' && 'token' in query) {
    return { ...(query as Record<string, unknown>), token: '[REDACTED]' };
  }
  return query;
};

export const scrubSentryEvent = <T extends Scrubbable>(event: T): T => {
  const { request } = event;
  if (request) {
    if (request.url) request.url = redactUrl(request.url);
    if (request.query_string !== undefined) request.query_string = scrubQuery(request.query_string);
    if (request.headers) {
      for (const name of Object.keys(request.headers)) {
        if (SECRET_HEADERS.includes(name.toLowerCase())) request.headers[name] = FILTERED;
      }
    }
    if (request.cookies !== undefined) request.cookies = FILTERED;
    if (request.data !== undefined) request.data = FILTERED;
    delete request.env;
  }
  if (event.user) {
    delete event.user.ip_address;
    delete event.user.email;
  }
  for (const crumb of event.breadcrumbs ?? []) {
    if (typeof crumb.data?.url === 'string') crumb.data.url = redactUrl(crumb.data.url);
  }
  // Codes can turn up in messages and stack locals; cut them like the admin does.
  return JSON.parse(maskGiftCardCodesInText(JSON.stringify(event))) as T;
};
