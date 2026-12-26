import type { OAuth2Client } from 'google-auth-library';
import env from '../../config/env.js';

export interface GoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

let client: OAuth2Client | null = null;

// Checking a token fetches Google's signing keys (then cached); without a
// limit a slow Google would hold the sign-in until the API's 29 seconds. The
// library retries a failed fetch up to 3 times, so the limit is on each try
// and on the whole check.
export const GOOGLE_CERTS_TIMEOUT_MS = 5_000;

const withDeadline = <T>(work: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Google sign-in check timed out')), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });

/**
 * Checks a Google Identity Services ID token: signed by Google, issued for
 * our client ID, not expired. Returns null for anything that doesn't pass.
 */
export const verifyGoogleIdToken = async (idToken: string): Promise<GoogleProfile | null> => {
  if (!env.googleClientId) return null;
  // The library loads with the first Google sign-in, not at cold start.
  client ??= new (await import('google-auth-library')).OAuth2Client({
    clientId: env.googleClientId,
    transporterOptions: {
      timeout: GOOGLE_CERTS_TIMEOUT_MS,
      // Node's own fetch (looked up per call), instead of the library loading
      // node-fetch: one HTTP client fewer, and tests can stub it.
      fetchImplementation: (input, init) => globalThis.fetch(input, init),
    },
  });
  try {
    const ticket = await withDeadline(
      client.verifyIdToken({ idToken, audience: env.googleClientId }),
      GOOGLE_CERTS_TIMEOUT_MS
    );
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) return null;
    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase(),
      emailVerified: payload.email_verified === true,
      name: payload.name || payload.email.split('@')[0] || 'Reader',
    };
  } catch {
    return null;
  }
};
