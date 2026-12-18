import mongoose, { Schema } from 'mongoose';

export interface RateLimitHitAttrs {
  // "<limiter name>:<client key>"
  _id: string;
  hits: number;
  resetTime: Date;
}

const rateLimitHitSchema = new Schema<RateLimitHitAttrs>(
  {
    _id: { type: String, required: true },
    hits: { type: Number, required: true },
    resetTime: { type: Date, required: true },
  },
  { versionKey: false, collection: 'ratelimithits' }
);

// MongoDB drops each window's counter shortly after it ends.
rateLimitHitSchema.index({ resetTime: 1 }, { expireAfterSeconds: 0 });

const RateLimitHit = mongoose.model<RateLimitHitAttrs>('RateLimitHit', rateLimitHitSchema);

export default RateLimitHit;
