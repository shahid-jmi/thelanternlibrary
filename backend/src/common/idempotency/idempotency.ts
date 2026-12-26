import { createHash, createHmac, randomUUID } from 'node:crypto';
import env from '../../config/env.js';
import AppError from '../errors/AppError.js';
import ValidationError from '../errors/ValidationError.js';
import CheckoutAttempt, { type CheckoutKind } from './checkoutAttempt.model.js';

/**
 * Checkout requests carry an Idempotency-Key header: one random value per
 * checkout attempt, made by the browser and kept through a refresh or a lost
 * connection. The first request with a key claims it before anything is taken
 * (stock, coupon use, gift card money); a repeat waits for that one and gets
 * the same order back. Nothing is taken twice, and no email goes twice.
 *
 * - The same key with different details is refused (409, IDEMPOTENCY_KEY_REUSED).
 * - A request that fails (out of stock, a code that stopped working, Razorpay
 *   down) gives its key back, so retrying with the same key works.
 * - Requests without a key work as before (no protection).
 */

export const IDEMPOTENCY_HEADER = 'Idempotency-Key';
const KEY_PATTERN = /^[A-Za-z0-9_-]{16,100}$/;
// A repeat waits this long for the first request to finish (inside the API's
// 29 seconds); a claim older than STALE_MS belongs to a request that died.
const WAIT_MS = 15_000;
const POLL_MS = 200;
const STALE_MS = 60_000;

/** The header's value, checked; null when there is none. */
export const readIdempotencyKey = (header: string | undefined): string | null => {
  if (header === undefined || header === '') return null;
  if (!KEY_PATTERN.test(header)) {
    throw new ValidationError('Validation failed', [
      { path: IDEMPOTENCY_HEADER, msg: 'Idempotency-Key must be 16-100 letters, digits, - or _' },
    ]);
  }
  return header;
};

// Object keys in a fixed order, so the same details always hash the same.
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
        .map((key) => [key, canonical((value as Record<string, unknown>)[key])])
    );
  }
  return value;
};

export const fingerprintOf = (value: unknown): string =>
  createHash('sha256')
    .update(JSON.stringify(canonical(value)))
    .digest('hex');

/**
 * The private order link for a keyed order. It is derived from the key with
 * a server secret rather than random, so a repeated request can hand back the
 * same working link while the database still stores only its hash, and the
 * link already emailed stays the one that works.
 */
export const orderLinkTokenFor = (key: string): string =>
  createHmac('sha256', env.jwtSecret).update(`order-link:${key}`).digest('base64url');

export class IdempotencyKeyReusedError extends AppError {
  constructor() {
    super(
      'This checkout was already used for a different order. Please check your order and try again.',
      409,
      null,
      'IDEMPOTENCY_KEY_REUSED'
    );
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface IdempotentRun<T> {
  kind: CheckoutKind;
  key: string | null;
  fingerprint: string;
  /** Does the work. Call `remember` as soon as the order or purchase exists. */
  run: (remember: (resultId: string) => Promise<void>) => Promise<T>;
  /** The result again, for a repeat (from what `remember` saved). */
  replay: (resultId: string) => Promise<T>;
}

export const runIdempotent = async <T>({
  kind,
  key,
  fingerprint,
  run,
  replay,
}: IdempotentRun<T>): Promise<T> => {
  if (!key) return run(async () => undefined);
  const id = `${kind}:${key}`;
  const deadline = Date.now() + WAIT_MS;

  for (;;) {
    const owner = randomUUID();
    try {
      await CheckoutAttempt.create({ _id: id, kind, fingerprint, owner });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const existing = await CheckoutAttempt.findById(id).lean().exec();
      if (!existing) continue; // Given back a moment ago: claim it.
      if (existing.fingerprint !== fingerprint) throw new IdempotencyKeyReusedError();
      if (existing.status === 'done' && existing.resultId) return replay(existing.resultId);
      const stale = Date.now() - existing.updatedAt.getTime() > STALE_MS;
      if (stale) {
        // The first request died. If it got as far as saving its order, that
        // order is the answer; otherwise the key is free again.
        if (existing.resultId) {
          await CheckoutAttempt.updateOne({ _id: id }, { $set: { status: 'done' } }).exec();
          return replay(existing.resultId);
        }
        await CheckoutAttempt.deleteOne({ _id: id, owner: existing.owner }).exec();
        continue;
      }
      if (Date.now() > deadline) {
        throw new AppError(
          'Your order is still being placed. Please wait a moment, then refresh.',
          409,
          null,
          'IDEMPOTENCY_IN_PROGRESS'
        );
      }
      await sleep(POLL_MS);
      continue;
    }

    // Ours: do the work. On any failure, give the key back (only our claim).
    try {
      const result = await run(async (resultId) => {
        await CheckoutAttempt.updateOne({ _id: id, owner }, { $set: { resultId } }).exec();
      });
      await CheckoutAttempt.updateOne({ _id: id, owner }, { $set: { status: 'done' } }).exec();
      return result;
    } catch (error) {
      await CheckoutAttempt.deleteOne({ _id: id, owner })
        .exec()
        .catch(() => undefined);
      throw error;
    }
  }
};
