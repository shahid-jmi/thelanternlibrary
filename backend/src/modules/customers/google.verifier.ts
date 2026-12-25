import type { OAuth2Client } from 'google-auth-library';
import env from '../../config/env.js';

export interface GoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

let client: OAuth2Client | null = null;

/**
 * Checks a Google Identity Services ID token: signed by Google, issued for
 * our client ID, not expired. Returns null for anything that doesn't pass.
 */
export const verifyGoogleIdToken = async (idToken: string): Promise<GoogleProfile | null> => {
  if (!env.googleClientId) return null;
  // The library loads with the first Google sign-in, not at cold start.
  client ??= new (await import('google-auth-library')).OAuth2Client(env.googleClientId);
  try {
    const ticket = await client.verifyIdToken({ idToken, audience: env.googleClientId });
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
