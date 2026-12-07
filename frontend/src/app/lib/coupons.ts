import type { AdminCoupon } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';

export type CouponState = 'active' | 'scheduled' | 'expired' | 'used_up' | 'off';

/** Where a coupon stands right now, for the admin list. */
export function couponState(coupon: AdminCoupon, now = Date.now()): CouponState {
  if (!coupon.isActive) return 'off';
  if (coupon.endsAt && Date.parse(coupon.endsAt) <= now) return 'expired';
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return 'used_up';
  if (coupon.startsAt && Date.parse(coupon.startsAt) > now) return 'scheduled';
  return 'active';
}

/** "10% off (up to ₹300)" / "₹100 off", in the admin's language. */
export function describeDiscount(
  coupon: Pick<AdminCoupon, 'discountType' | 'value' | 'maxDiscount'>,
  t: (key: string, options?: Record<string, unknown>) => string
): string {
  if (coupon.discountType === 'fixed') {
    return t('admin.coupons.fixedOff', { amount: formatPrice(coupon.value) });
  }
  const percent = t('admin.coupons.percentOff', { value: coupon.value });
  return coupon.maxDiscount !== null
    ? `${percent} ${t('admin.coupons.upTo', { amount: formatPrice(coupon.maxDiscount) })}`
    : percent;
}
