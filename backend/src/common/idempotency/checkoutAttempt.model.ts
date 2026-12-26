import mongoose, { Schema } from 'mongoose';

// One checkout attempt, keyed by the random Idempotency-Key the browser sends
// (`_id` is "<kind>:<key>"). Claimed before anything is taken (stock, coupon,
// gift card), so a repeated request (a retry after a lost connection, two
// taps, a refresh) gets the first result back instead of a second order.
// Kept two days: keys live in one browser tab's session.
export const CHECKOUT_KINDS = ['order', 'gift-card'] as const;
export type CheckoutKind = (typeof CHECKOUT_KINDS)[number];

export interface CheckoutAttemptAttrs {
  _id: string;
  kind: CheckoutKind;
  // sha256 of what was asked for: the same key with other details is refused.
  fingerprint: string;
  status: 'pending' | 'done';
  // Who holds the claim, so a failed attempt only ever removes its own.
  owner: string;
  // The order or gift card purchase made, once it exists.
  resultId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<CheckoutAttemptAttrs>(
  {
    _id: { type: String, required: true },
    kind: { type: String, enum: CHECKOUT_KINDS, required: true },
    fingerprint: { type: String, required: true },
    status: { type: String, enum: ['pending', 'done'], default: 'pending' },
    owner: { type: String, required: true },
    resultId: { type: String, default: null },
  },
  { timestamps: true, versionKey: false }
);
schema.index({ createdAt: 1 }, { expireAfterSeconds: 2 * 24 * 60 * 60 });

const CheckoutAttempt = mongoose.model('CheckoutAttempt', schema);

export default CheckoutAttempt;
