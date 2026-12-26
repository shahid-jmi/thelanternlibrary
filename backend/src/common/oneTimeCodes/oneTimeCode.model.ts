import mongoose, { Schema } from 'mongoose';

// What a code proves. One live code per purpose and destination.
// sign-in: the right password was typed for an account under a guessing
// attack, and the code proves the inbox too (customer login step-up).
export const CODE_PURPOSES = ['verify-email', 'sign-in'] as const;
export type CodePurpose = (typeof CODE_PURPOSES)[number];

// How the code travels. Only email today; a phone number (SMS or WhatsApp)
// would be another channel with the same rules.
export const CODE_CHANNELS = ['email'] as const;
export type CodeChannel = (typeof CODE_CHANNELS)[number];

export interface OneTimeCodeAttrs {
  purpose: CodePurpose;
  channel: CodeChannel;
  /** The email address (or, later, phone number) the code was sent to. */
  destination: string;
  /** HMAC of the code; null once it has been used. */
  codeHash: string | null;
  expiresAt: Date;
  /** Wrong guesses at the current code, from everyone. */
  attempts: number;
  /** Wrong guesses at the current code per connection (a hash of its IP). */
  attemptsByClient?: Map<string, number>;
  lastSentAt: Date;
  /** Codes sent since sendWindowStart, to cap how many go out an hour. */
  sendCount: number;
  sendWindowStart: Date;
  /** When the record can go: after both the code and the send window end. */
  purgeAt: Date;
}

const oneTimeCodeSchema = new Schema<OneTimeCodeAttrs>(
  {
    purpose: { type: String, enum: CODE_PURPOSES, required: true },
    channel: { type: String, enum: CODE_CHANNELS, required: true },
    destination: { type: String, required: true },
    codeHash: { type: String, default: null },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    attemptsByClient: { type: Map, of: Number, default: {} },
    lastSentAt: { type: Date, required: true },
    sendCount: { type: Number, default: 0 },
    sendWindowStart: { type: Date, required: true },
    purgeAt: { type: Date, required: true },
  },
  { versionKey: false }
);

oneTimeCodeSchema.index({ purpose: 1, destination: 1 }, { unique: true });
oneTimeCodeSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

const OneTimeCode = mongoose.model('OneTimeCode', oneTimeCodeSchema);

export default OneTimeCode;
