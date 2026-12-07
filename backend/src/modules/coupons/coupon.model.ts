import mongoose, { Schema, type Types } from 'mongoose';

export const DISCOUNT_TYPES = ['percent', 'fixed'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export interface CouponAttrs {
  // Stored upper-case; customers can type it in any case.
  code: string;
  // Shown to the customer once applied, e.g. "10% off for Gathering guests".
  description: string;
  discountType: DiscountType;
  // Percent (1–100) or whole rupees off.
  value: number;
  // Cap on a percent discount, in rupees. null = no cap.
  maxDiscount: number | null;
  // Smallest cart subtotal the code works on. null = any.
  minSubtotal: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  // Total uses allowed across all customers. null = unlimited.
  usageLimit: number | null;
  // One use per customer (by account, or by phone number for guests).
  oncePerCustomer: boolean;
  // Orders currently holding this code; a cancelled order gives its use back.
  usedCount: number;
  isActive: boolean;
}

export interface CouponLean extends CouponAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const couponSchema = new Schema<CouponAttrs>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, trim: true, default: '' },
    discountType: { type: String, enum: DISCOUNT_TYPES, required: true },
    value: { type: Number, required: true, min: 1 },
    maxDiscount: { type: Number, default: null, min: 0 },
    minSubtotal: { type: Number, default: null, min: 0 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    usageLimit: { type: Number, default: null, min: 1 },
    oncePerCustomer: { type: Boolean, default: false },
    usedCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

const Coupon = mongoose.model('Coupon', couponSchema);

export default Coupon;
