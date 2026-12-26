import crypto from 'node:crypto';
import RevokedSession from './revokedSession.model.js';

/**
 * Signing out ends one session: the token the browser sent. Every other
 * device stays signed in (changing the password is how to end them all).
 * Tokens are JWTs, so "ended" means remembered here until they'd expire.
 */
const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

/** exp is the token's own expiry, in seconds (the JWT `exp` claim). */
export const endSession = async (token: string, exp: number | undefined): Promise<void> => {
  // A token without an expiry is kept out for 31 days, longer than any session.
  const expiresAt = new Date(exp ? exp * 1000 : Date.now() + 31 * 24 * 60 * 60 * 1000);
  await RevokedSession.updateOne(
    { _id: hashToken(token) },
    { $setOnInsert: { expiresAt } },
    { upsert: true }
  ).exec();
};

export const isSessionEnded = async (token: string): Promise<boolean> =>
  (await RevokedSession.exists({ _id: hashToken(token) }).exec()) !== null;
