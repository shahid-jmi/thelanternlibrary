import { describe, expect, it } from 'vitest';
import type { AdminCoupon } from '@/app/api/types';
import { couponState, describeDiscount } from '@/app/lib/coupons';

const base: AdminCoupon = {
  _id: 'c1',
  code: 'EID10',
  description: '',
  discountType: 'percent',
  value: 10,
  maxDiscount: null,
  minSubtotal: null,
  startsAt: null,
  endsAt: null,
  usageLimit: null,
  oncePerCustomer: false,
  firstOrderOnly: false,
  signedInOnly: false,
  showInPopup: false,
  isActive: true,
  usedCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const now = Date.parse('2026-06-01T00:00:00.000Z');

describe('couponState', () => {
  it('reports why a code is not usable', () => {
    expect(couponState(base, now)).toBe('active');
    expect(couponState({ ...base, isActive: false }, now)).toBe('off');
    expect(couponState({ ...base, endsAt: '2026-05-01T00:00:00.000Z' }, now)).toBe('expired');
    expect(couponState({ ...base, startsAt: '2026-07-01T00:00:00.000Z' }, now)).toBe('scheduled');
    expect(couponState({ ...base, usageLimit: 3, usedCount: 3 }, now)).toBe('used_up');
  });
});

describe('describeDiscount', () => {
  // Echoes the key and options, to check which message is picked.
  const t = (key: string, options?: Record<string, unknown>) =>
    `${key.split('.').pop()}:${Object.values(options ?? {}).join(',')}`;

  it('describes percent and fixed codes', () => {
    expect(describeDiscount({ discountType: 'percent', value: 10, maxDiscount: 300 }, t)).toBe(
      'percentOff:10 upTo:₹300'
    );
    expect(describeDiscount({ discountType: 'fixed', value: 100, maxDiscount: null }, t)).toBe(
      'fixedOff:₹100'
    );
  });
});
