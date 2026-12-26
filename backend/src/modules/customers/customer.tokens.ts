import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';

export interface CustomerTokenPayload {
  sub: string;
  tv: number;
}

// What jwt.verify hands back: the payload plus its timestamps (seconds).
export interface VerifiedCustomerToken extends CustomerTokenPayload {
  iat?: number;
  exp?: number;
}

// A week, renewed while in use: a token more than a day old gets a fresh
// week on the next signed-in request (see authenticateCustomer.ts). Someone
// away for over a week signs in again.
export const CUSTOMER_SESSION_DAYS = 7;
export const RENEW_AFTER_SECONDS = 24 * 60 * 60;

// Customer logins are signed with a key derived from JWT_SECRET but distinct
// from the admin key, so a customer token can never pass as an admin token
// (or the other way round), with no extra environment variable to manage.
const customerSecret = crypto
  .createHmac('sha256', env.jwtSecret)
  .update('customer-session')
  .digest('hex');

const AUDIENCE = 'customer';

export const signCustomerToken = (payload: CustomerTokenPayload): string =>
  jwt.sign({ sub: payload.sub, tv: payload.tv }, customerSecret, {
    expiresIn: `${CUSTOMER_SESSION_DAYS}d`,
    audience: AUDIENCE,
  });

export const verifyCustomerToken = (token: string): VerifiedCustomerToken =>
  jwt.verify(token, customerSecret, { audience: AUDIENCE }) as VerifiedCustomerToken;

/** A token old enough to swap for a fresh week. */
export const shouldRenewCustomerToken = (
  { iat }: VerifiedCustomerToken,
  now = Date.now()
): boolean => typeof iat !== 'number' || now / 1000 - iat >= RENEW_AFTER_SECONDS;

// One-time tokens (email verification, password reset) are random; only
// their SHA-256 hash is stored, so a database leak doesn't expose live links.
export const createOneTimeToken = (): { raw: string; hash: string } => {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: hashOneTimeToken(raw) };
};

export const hashOneTimeToken = (raw: string): string =>
  crypto.createHash('sha256').update(raw).digest('hex');

// Short-lived proof that someone just signed in with Facebook and still has a
// step to finish within 15 minutes: confirming they want a new account
// (signed in from the sign-in page) and/or typing an email Facebook didn't give.
// It is never accepted as a login session.
export interface FacebookSignupPayload {
  fid: string;
  name: string;
  // The email Facebook shared, if any; otherwise the customer types one in.
  email: string | null;
}

const FACEBOOK_SIGNUP_AUDIENCE = 'facebook-signup';

export const signFacebookSignupToken = (payload: FacebookSignupPayload): string =>
  jwt.sign(payload, customerSecret, { expiresIn: '15m', audience: FACEBOOK_SIGNUP_AUDIENCE });

export const verifyFacebookSignupToken = (token: string): FacebookSignupPayload | null => {
  try {
    const payload = jwt.verify(token, customerSecret, {
      audience: FACEBOOK_SIGNUP_AUDIENCE,
    }) as FacebookSignupPayload;
    return typeof payload.fid === 'string' ? payload : null;
  } catch {
    return null;
  }
};
