import type { CorsOptions } from 'cors';
import env from './env.js';

// Local dev servers run on varying ports (Vite, CRA, etc.); allow any
// localhost port, but only outside production.
const LOCALHOST_ORIGIN = /^http:\/\/localhost:\d+$/;

const isAllowedOrigin = (origin: string): boolean => {
  if (env.corsOrigins.includes(origin)) {
    return true;
  }

  if (env.nodeEnv !== 'production' && LOCALHOST_ORIGIN.test(origin)) {
    return true;
  }

  return false;
};

const createCorsOptions = (): CorsOptions => ({
  origin(origin, callback) {
    // Non-browser clients (curl, server-to-server) send no Origin header.
    if (!origin || isAllowedOrigin(origin)) {
      callback(null, true);
      return;
    }

    // Not an error: the request is answered as usual, just without the
    // Access-Control-Allow-Origin header, so the browser won't hand the reply
    // to that site. (An Error here made a 500 and filled the error logs.)
    callback(null, false);
  },
  // The frontend authenticates with a Bearer token (see authenticateAdmin.ts),
  // not cookies, so credentialed CORS isn't required. Flip this to true if
  // cookie-based auth is introduced later.
  credentials: false,
  // A renewed customer session (see authenticateCustomer.ts).
  exposedHeaders: ['X-Session-Token', 'X-Request-Id'],
});

export default createCorsOptions;
