import mongoose, { Schema, type Types } from 'mongoose';

// One change an admin made: who, when, what, and to which item. Written by
// the activity middleware for every successful admin change; kept a year.
export interface AdminActivityAttrs {
  adminId: Types.ObjectId | null;
  adminEmail: string;
  // e.g. "book", "order", "coupon", "settings".
  entityType: string;
  entityId: string | null;
  // The item's name at the time ("The Alchemist", "LL-1042", "EID10").
  entityLabel: string;
  // Human summary: "Edited book", "Order marked shipped".
  action: string;
  // Extra detail: "Price ₹400 → ₹350".
  detail: string;
  method: string;
  path: string;
}

export interface AdminActivityLean extends AdminActivityAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
}

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

const activitySchema = new Schema<AdminActivityAttrs>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'Admin', default: null },
    adminEmail: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, default: null },
    entityLabel: { type: String, default: '' },
    action: { type: String, required: true },
    detail: { type: String, default: '' },
    method: { type: String, required: true },
    path: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

activitySchema.index({ createdAt: -1 });
activitySchema.index({ adminEmail: 1, createdAt: -1 });
activitySchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
// Old entries clear themselves out after a year.
activitySchema.index({ createdAt: 1 }, { expireAfterSeconds: ONE_YEAR_SECONDS, name: 'expire' });

const AdminActivity = mongoose.model('AdminActivity', activitySchema);

export default AdminActivity;
