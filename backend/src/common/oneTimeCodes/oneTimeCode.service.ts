import crypto from 'node:crypto';
import env from '../../config/env.js';
import OneTimeCode, { type CodeChannel, type CodePurpose } from './oneTimeCode.model.js';

// Six-digit codes that prove someone can read a message sent to an address.
// This file only makes and checks codes; the caller delivers them (an email
// today), so a new channel such as SMS needs no change here.

export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const MAX_SENDS_PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;

// Keyed with the app's secret: six digits are quick to guess offline, so a
// plain hash in a leaked database would give the codes away.
const codeKey = crypto.createHmac('sha256', env.jwtSecret).update('one-time-codes').digest();
const hashCode = (purpose: CodePurpose, destination: string, code: string): string =>
  crypto.createHmac('sha256', codeKey).update(`${purpose}:${destination}:${code}`).digest('hex');

const normalize = (destination: string) => destination.trim().toLowerCase();

export type IssuedCode = { code: string } | { retryAfterSeconds: number };

/**
 * A fresh code for the destination, replacing any earlier one, unless one
 * was sent under a minute ago or five have gone out this hour (then it says
 * how long to wait, and the earlier code still works).
 */
export const issueCode = async (input: {
  purpose: CodePurpose;
  channel: CodeChannel;
  destination: string;
  now?: Date;
}): Promise<IssuedCode> => {
  const now = input.now ?? new Date();
  const destination = normalize(input.destination);
  const existing = await OneTimeCode.findOne({ purpose: input.purpose, destination }).lean().exec();

  const windowOpen = existing && now.getTime() - existing.sendWindowStart.getTime() < HOUR_MS;
  if (existing) {
    const sinceLast = now.getTime() - existing.lastSentAt.getTime();
    if (sinceLast < RESEND_COOLDOWN_MS) {
      return { retryAfterSeconds: Math.ceil((RESEND_COOLDOWN_MS - sinceLast) / 1000) };
    }
    if (windowOpen && existing.sendCount >= MAX_SENDS_PER_HOUR) {
      const windowEnd = existing.sendWindowStart.getTime() + HOUR_MS;
      return { retryAfterSeconds: Math.ceil((windowEnd - now.getTime()) / 1000) };
    }
  }

  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  const sendWindowStart = windowOpen ? existing.sendWindowStart : now;
  await OneTimeCode.updateOne(
    { purpose: input.purpose, destination },
    {
      $set: {
        channel: input.channel,
        codeHash: hashCode(input.purpose, destination, code),
        expiresAt: new Date(now.getTime() + CODE_TTL_MS),
        attempts: 0,
        lastSentAt: now,
        sendCount: windowOpen ? existing.sendCount + 1 : 1,
        sendWindowStart,
        purgeAt: new Date(
          Math.max(now.getTime() + CODE_TTL_MS, sendWindowStart.getTime() + HOUR_MS)
        ),
      },
    },
    { upsert: true }
  ).exec();
  return { code };
};

export type CodeCheck = 'ok' | 'wrong' | 'expired' | 'too_many';

/**
 * Checks a code typed in. A right code works once; five wrong guesses use the
 * code up, so a new one has to be sent.
 */
export const checkCode = async (input: {
  purpose: CodePurpose;
  destination: string;
  code: string;
  now?: Date;
}): Promise<CodeCheck> => {
  const now = input.now ?? new Date();
  const destination = normalize(input.destination);
  const record = await OneTimeCode.findOne({ purpose: input.purpose, destination }).lean().exec();
  if (!record?.codeHash || record.expiresAt <= now) return 'expired';
  if (record.attempts >= MAX_ATTEMPTS) return 'too_many';

  const typed = Buffer.from(hashCode(input.purpose, destination, input.code), 'hex');
  const stored = Buffer.from(record.codeHash, 'hex');
  if (typed.length === stored.length && crypto.timingSafeEqual(typed, stored)) {
    // Used up as it's accepted, so two requests can't both get in with it.
    const used = await OneTimeCode.updateOne(
      { _id: record._id, codeHash: record.codeHash },
      { $set: { codeHash: null } }
    ).exec();
    return used.modifiedCount === 1 ? 'ok' : 'expired';
  }

  const guessed = await OneTimeCode.findOneAndUpdate(
    { _id: record._id },
    { $inc: { attempts: 1 } },
    { new: true }
  )
    .lean()
    .exec();
  return (guessed?.attempts ?? MAX_ATTEMPTS) >= MAX_ATTEMPTS ? 'too_many' : 'wrong';
};
