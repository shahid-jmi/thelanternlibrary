import type { ClientRateLimitInfo, Options, Store } from 'express-rate-limit';
import RateLimitHit, { type RateLimitHitAttrs } from './rateLimitHit.model.js';

const DUPLICATE_KEY = 11000;

/**
 * express-rate-limit store kept in MongoDB, so every server (every Lambda
 * container, every Render instance) counts against the same limit. Each hit
 * is one atomic update: a window that has ended restarts at 1, otherwise the
 * count goes up by 1.
 */
export class MongoRateLimitStore implements Store {
  readonly localKeys = false;
  readonly prefix: string;
  private windowMs = 60_000;

  constructor(name: string) {
    this.prefix = `${name}:`;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  private id(key: string): string {
    return `${this.prefix}${key}`;
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const doc = await RateLimitHit.findById(this.id(key)).lean<RateLimitHitAttrs>().exec();
    if (!doc || doc.resetTime.getTime() <= Date.now()) return undefined;
    return { totalHits: doc.hits, resetTime: doc.resetTime };
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const now = new Date();
    const nextReset = new Date(now.getTime() + this.windowMs);
    const expired = { $lte: [{ $ifNull: ['$resetTime', now] }, now] };
    const update = [
      {
        $set: {
          hits: { $cond: [expired, 1, { $add: ['$hits', 1] }] },
          resetTime: { $cond: [expired, nextReset, '$resetTime'] },
        },
      },
    ];

    const run = () =>
      RateLimitHit.findOneAndUpdate({ _id: this.id(key) }, update, {
        upsert: true,
        new: true,
      })
        .lean<RateLimitHitAttrs>()
        .exec();

    let doc: RateLimitHitAttrs | null;
    try {
      doc = await run();
    } catch (error) {
      // Two first hits at once: both tried to insert. The loser retries as an update.
      if ((error as { code?: number }).code !== DUPLICATE_KEY) throw error;
      doc = await run();
    }
    return { totalHits: doc!.hits, resetTime: doc!.resetTime };
  }

  async decrement(key: string): Promise<void> {
    await RateLimitHit.updateOne(
      { _id: this.id(key), hits: { $gt: 0 }, resetTime: { $gt: new Date() } },
      { $inc: { hits: -1 } }
    ).exec();
  }

  async resetKey(key: string): Promise<void> {
    await RateLimitHit.deleteOne({ _id: this.id(key) }).exec();
  }
}
