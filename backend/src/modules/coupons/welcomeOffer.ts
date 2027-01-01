import Coupon, { type CouponLean, type DiscountType } from './coupon.model.js';
import { checkCoupon, couponShopperProblem } from './coupon.service.js';
import { accountShopper } from '../orders/firstOrder.js';
import { hasCustomerUsed } from '../orders/order.quote.js';

// The offer the shop announces: of the coupons switched to "Show in the
// popup", the newest one that can be used right now. Its description is the
// headline. The popup shows it once per browser (a new one shows again), and
// checkout and the account page offer it; whether an order may have it is
// decided by the coupon's own rules, at checkout.

/** What the shop says about the offer. */
export interface WelcomeOfferTerms {
  // Tells offers apart (the browser remembers which it has shown).
  id: string;
  description: string;
  discountType: DiscountType;
  value: number;
  // Percent discounts: at most this many rupees off. null = no cap.
  maxDiscount: number | null;
  // Smallest order it works on. null = any.
  minSubtotal: number | null;
  endsAt: Date | null;
  firstOrderOnly: boolean;
  signedInOnly: boolean;
  // The code to type, for anyone. null for signed-in-only offers: those are
  // given to customers once they've signed in.
  code: string | null;
}

export interface CustomerWelcomeOffer {
  // This customer can use it on their next order.
  eligible: boolean;
  // The offer, with its code, only when eligible.
  offer: (WelcomeOfferTerms & { code: string }) | null;
}

const termsOf = (coupon: CouponLean): WelcomeOfferTerms => ({
  id: coupon._id.toString(),
  description: coupon.description,
  discountType: coupon.discountType,
  value: coupon.value,
  maxDiscount: coupon.maxDiscount,
  minSubtotal: coupon.minSubtotal,
  endsAt: coupon.endsAt,
  firstOrderOnly: coupon.firstOrderOnly ?? false,
  signedInOnly: coupon.signedInOnly ?? false,
  code: coupon.signedInOnly ? null : coupon.code,
});

/**
 * The coupons shown in the popup that can be used right now (switched on,
 * started, not ended, uses left; any cart size: the minimum is in the small
 * print), newest first.
 */
const findAnnouncedCoupons = async (): Promise<CouponLean[]> => {
  const marked = await Coupon.find({ showInPopup: true, isActive: true })
    .sort({ createdAt: -1, _id: -1 })
    .select('code')
    .lean<Pick<CouponLean, 'code'>[]>()
    .exec();
  const usable: CouponLean[] = [];
  for (const { code } of marked) {
    const check = await checkCoupon(code, Number.MAX_SAFE_INTEGER);
    if (check.ok) usable.push(check.coupon);
  }
  return usable;
};

/** For the popup and the shop: the newest announced offer, or null. */
export const getPublicWelcomeOffer = async (): Promise<WelcomeOfferTerms | null> => {
  const [newest] = await findAnnouncedCoupons();
  return newest ? termsOf(newest) : null;
};

/** For a signed-in customer: the newest announced offer their next order can have. */
export const getCustomerWelcomeOffer = async (
  customerId: string
): Promise<CustomerWelcomeOffer> => {
  const coupons = await findAnnouncedCoupons();
  if (coupons.length === 0) return { eligible: false, offer: null };
  const shopper = await accountShopper(customerId);
  for (const coupon of coupons) {
    if (await couponShopperProblem(coupon, shopper)) continue;
    if (
      coupon.oncePerCustomer &&
      (await hasCustomerUsed(coupon.code, customerId, shopper.phones?.[0] ?? ''))
    ) {
      continue;
    }
    return { eligible: true, offer: { ...termsOf(coupon), code: coupon.code } };
  }
  return { eligible: false, offer: null };
};
