import mongoose, { Schema } from 'mongoose';

export interface RevokedSessionAttrs {
  // SHA-256 of the signed-out token: the token itself is never stored.
  _id: string;
  // When the token would have expired anyway; MongoDB drops the row then.
  expiresAt: Date;
}

const revokedSessionSchema = new Schema<RevokedSessionAttrs>(
  {
    _id: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false, collection: 'revokedsessions' }
);

revokedSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RevokedSession = mongoose.model<RevokedSessionAttrs>('RevokedSession', revokedSessionSchema);

export default RevokedSession;
