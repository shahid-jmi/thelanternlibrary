import argon2 from 'argon2';
import bcrypt from 'bcryptjs';
import logger from './logger.js';

// The one place passwords are hashed and checked. New hashes are Argon2id
// (OWASP's minimum settings); hashes from before the switch are bcrypt and
// still verify, and are swapped for Argon2id at the next sign-in.
const ARGON2_PARAMS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

const ARGON2ID_PREFIX = '$argon2id$';
// $2a$ / $2b$ / $2y$, a two-digit cost, then 22 salt + 31 hash characters.
const BCRYPT_HASH = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

export const hashPassword = (password: string): Promise<string> =>
  argon2.hash(password, { type: argon2.argon2id, ...ARGON2_PARAMS });

/** False for a wrong password, and for a missing or malformed hash. */
export const verifyPassword = async (
  password: string,
  storedHash: string | null | undefined
): Promise<boolean> => {
  if (!storedHash) return false;
  try {
    if (storedHash.startsWith(ARGON2ID_PREFIX)) return await argon2.verify(storedHash, password);
    if (BCRYPT_HASH.test(storedHash)) return await bcrypt.compare(password, storedHash);
  } catch {
    // A corrupt hash: argon2 throws on one it can't parse.
  }
  return false;
};

/** True for bcrypt hashes and for Argon2id hashes made with other settings. */
export const needsRehash = (storedHash: string): boolean => {
  if (!storedHash.startsWith(ARGON2ID_PREFIX)) return true;
  try {
    return argon2.needsRehash(storedHash, ARGON2_PARAMS);
  } catch {
    return true;
  }
};

/**
 * After a sign-in whose password just matched `verifiedHash`: if that hash is
 * out of date, hash the password again and hand the new hash to `replaceHash`,
 * which must only write it if the stored hash is still `verifiedHash`. A
 * failure is logged and swallowed, so the sign-in still succeeds.
 */
export const upgradeHashIfNeeded = async (
  password: string,
  verifiedHash: string,
  replaceHash: (newHash: string) => Promise<unknown>,
  logContext: Record<string, string>
): Promise<void> => {
  if (!needsRehash(verifiedHash)) return;
  try {
    await replaceHash(await hashPassword(password));
  } catch (error) {
    // The name only: the message or the error object could carry the hash.
    logger.warn(
      { ...logContext, errorName: error instanceof Error ? error.name : typeof error },
      'Password rehash failed; the sign-in went ahead'
    );
  }
};
