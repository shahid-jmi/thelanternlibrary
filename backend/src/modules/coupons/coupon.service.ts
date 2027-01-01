import type { Types } from 'mongoose';
import NotFoundError from '../../common/errors/NotFoundError.js';
import ConflictError from '../../common/errors/ConflictError.js';
import Coupon, { type CouponAttrs, type CouponLean, type DiscountType } from './coupon.model.js';
import {
  contains,
  type AdminListQuery,
  type AdminPage,
} from '../../common/validation/adminList.js';
import { findPage } from '../../common/utils/paging.js';
import type { UpsertCouponInput } from './coupon.validators.js';
import { rupees } from '../../common/utils/emailLayout.js';
import { hasEarlierOrder, type Shopper } from '../orders/firstOrder.js';

export interface AdminCouponDto {
  _id: Types.ObjectId;
  code: string;
  description: string;
  discountType: DiscountType;
  value: number;
  maxDiscount: number | null;
  minSubtotal: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  oncePerCustomer: boolean;
  firstOrderOnly: boolean;
  signedInOnly: boolean;
  showInPopup: boolean;
  usedCount: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const toAdminCouponDto = (coupon: CouponLean): AdminCouponDto => ({
  _id: coupon._id,
  code: coupon.code,
  description: coupon.description,
  discountType: coupon.discountType,
  value: coupon.value,
  maxDiscount: coupon.maxDiscount,
  minSubtotal: coupon.minSubtotal,
  startsAt: coupon.startsAt,
  endsAt: coupon.endsAt,
  usageLimit: coupon.usageLimit,
  oncePerCustomer: coupon.oncePerCustomer,
  // Saved before these existed: off.
  firstOrderOnly: coupon.firstOrderOnly ?? false,
  signedInOnly: coupon.signedInOnly ?? false,
  showInPopup: coupon.showInPopup ?? false,
  usedCount: coupon.usedCount,
  isActive: coupon.isActive,
  createdAt: coupon.createdAt,
  updatedAt: coupon.updatedAt,
});

// ── Applying a code ─────────────────────────────────────────────────────────

export type CouponCheck =
  { ok: true; coupon: CouponLean; discount: number } | { ok: false; error: string };

export const discountFor = (
  coupon: Pick<CouponLean, 'discountType' | 'value' | 'maxDiscount'>,
  subtotal: number
): number => {
  const raw =
    coupon.discountType === 'percent' ? Math.floor((subtotal * coupon.value) / 100) : coupon.value;
  const capped = coupon.maxDiscount !== null ? Math.min(raw, coupon.maxDiscount) : raw;
  // Never more than the items cost.
  return Math.max(0, Math.min(capped, subtotal));
};

// Whether a code can be used on a cart with this subtotal right now, and how
// much it takes off. Per-customer limits are checked when the order is placed
// (see hasCustomerUsed), since a quote doesn't know who's buying.
export const checkCoupon = async (
  code: string,
  subtotal: number,
  now = new Date()
): Promise<CouponCheck> => {
  const coupon = await Coupon.findOne({ code: code.toUpperCase() }).lean<CouponLean>().exec();
  if (!coupon || !coupon.isActive) return { ok: false, error: "That code isn't valid" };
  if (coupon.startsAt && coupon.startsAt > now) {
    return { ok: false, error: "That code isn't active yet" };
  }
  if (coupon.endsAt && coupon.endsAt <= now) return { ok: false, error: 'That code has expired' };
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, error: 'That code has been fully used' };
  }
  if (coupon.minSubtotal !== null && subtotal < coupon.minSubtotal) {
    return {
      ok: false,
      error: `Add ${rupees(coupon.minSubtotal - subtotal)} more to use this code`,
    };
  }
  return { ok: true, coupon, discount: discountFor(coupon, subtotal) };
};

export const SIGN_IN_FOR_CODE = 'Sign in or create an account to use this code';
export const FIRST_ORDER_ONLY = 'This code is for your first order only';

/**
 * The rules about who may use a code: signed in only, first order only.
 * `shopper` is who is buying as far as is known; null for a guest whose phone
 * and email aren't known yet (a cart quote), when "first order" waits for the
 * order itself. Returns why it can't be used, or null.
 */
export const couponShopperProblem = async (
  coupon: Pick<CouponLean, 'firstOrderOnly' | 'signedInOnly'>,
  shopper: Shopper | null
): Promise<string | null> => {
  if (coupon.signedInOnly && !shopper?.customerId) return SIGN_IN_FOR_CODE;
  if (coupon.firstOrderOnly && shopper && (await hasEarlierOrder(shopper))) {
    return FIRST_ORDER_ONLY;
  }
  return null;
};

// Takes one use, atomically, so two orders racing for the last use can't both
// get it. Returns false if the limit was reached in the meantime.
export const redeemCoupon = async (couponId: Types.ObjectId): Promise<boolean> => {
  const updated = await Coupon.findOneAndUpdate(
    {
      _id: couponId,
      $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }],
    },
    { $inc: { usedCount: 1 } }
  ).exec();
  return updated !== null;
};

// Gives a use back (the order was cancelled, or failed to save).
export const releaseCoupon = async (code: string): Promise<void> => {
  await Coupon.updateOne({ code, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }).exec();
};

// Counts a use again without checking the limit: for an order that expired
// (giving its use back) but was then paid at the discounted price.
export const retakeCoupon = async (code: string): Promise<void> => {
  await Coupon.updateOne({ code }, { $inc: { usedCount: 1 } }).exec();
};

// ── Admin ───────────────────────────────────────────────────────────────────

const isDuplicateKey = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;

const duplicate = (code: string) =>
  new ConflictError('A coupon with that code already exists', [
    { path: 'code', msg: `${code} is already used by another coupon` },
  ]);

/** One page of coupons; the search (code or description) covers them all. */
export const listCoupons = async (query: AdminListQuery): Promise<AdminPage<AdminCouponDto>> => {
  const filter = query.search
    ? { $or: [{ code: contains(query.search) }, { description: contains(query.search) }] }
    : {};
  const { items, total } = await findPage<CouponLean, CouponAttrs>(
    Coupon,
    filter,
    { createdAt: -1, _id: -1 },
    query
  );
  return { items: items.map(toAdminCouponDto), total, page: query.page, pageSize: query.pageSize };
};

/** One coupon for the admin's edit form. */
export const getCoupon = async (id: string): Promise<AdminCouponDto> => {
  const coupon = await Coupon.findById(id).lean<CouponLean>().exec();
  if (!coupon) throw new NotFoundError('Coupon not found');
  return toAdminCouponDto(coupon);
};

// Checked up front for a clear error; the unique index still catches two
// admins saving the same code at the same moment.
const assertCodeFree = async (code: string, excludeId?: string): Promise<void> => {
  const taken = await Coupon.exists({
    code,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).exec();
  if (taken) throw duplicate(code);
};

export const createCoupon = async (input: UpsertCouponInput): Promise<AdminCouponDto> => {
  await assertCodeFree(input.code);
  try {
    const created = await Coupon.create(input);
    return toAdminCouponDto(created.toObject() as unknown as CouponLean);
  } catch (error) {
    if (isDuplicateKey(error)) throw duplicate(input.code);
    throw error;
  }
};

export const updateCoupon = async (
  id: string,
  input: UpsertCouponInput
): Promise<AdminCouponDto> => {
  await assertCodeFree(input.code, id);
  try {
    const updated = await Coupon.findByIdAndUpdate(id, input, { new: true, runValidators: true })
      .lean<CouponLean>()
      .exec();
    if (!updated) throw new NotFoundError('Coupon not found');
    return toAdminCouponDto(updated);
  } catch (error) {
    if (isDuplicateKey(error)) throw duplicate(input.code);
    throw error;
  }
};

// Orders keep their own copy of the code and discount, so deleting a coupon
// never changes a past order.
export const deleteCoupon = async (id: string): Promise<void> => {
  const deleted = await Coupon.findByIdAndDelete(id).exec();
  if (!deleted) throw new NotFoundError('Coupon not found');
};
