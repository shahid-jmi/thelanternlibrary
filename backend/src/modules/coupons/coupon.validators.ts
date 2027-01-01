import { z } from 'zod';
import { objectId } from '../../common/validation/objectId.js';
import { DISCOUNT_TYPES } from './coupon.model.js';

export const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,30}$/;

// What a customer types at checkout: trimmed and upper-cased, so "eid10 "
// finds EID10. Blank = no code.
export const couponCodeInput = z
  .string()
  .trim()
  .max(30, 'That code is too long')
  .transform((value) => value.toUpperCase())
  .optional()
  .transform((value) => (value ? value : undefined));

export const couponIdParamsSchema = z.object({
  id: objectId('Invalid coupon id'),
});

const wholeRupees = (label: string) =>
  z.coerce
    .number({ message: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(0, `${label} cannot be negative`);

const optionalDate = z
  .union([z.null(), z.literal(''), z.coerce.date({ message: 'Enter a valid date' })])
  .transform((value) => (value ? value : null))
  .optional()
  .transform((value) => value ?? null);

export const upsertCouponBodySchema = z
  .object({
    code: z
      .string({ message: 'Code is required' })
      .trim()
      .transform((value) => value.toUpperCase())
      .pipe(
        z
          .string()
          .regex(
            COUPON_CODE_PATTERN,
            'Use 3–30 letters, numbers, dashes or underscores (no spaces)'
          )
      ),
    // The offer's headline in the popup and at checkout.
    description: z
      .string({ message: 'Description is required' })
      .trim()
      .min(1, 'Description is required')
      .max(160, 'Description is too long'),
    discountType: z.enum(DISCOUNT_TYPES, { message: 'Choose percent or fixed amount' }),
    value: wholeRupees('Discount').min(1, 'Discount must be at least 1'),
    maxDiscount: wholeRupees('Maximum discount').nullable().default(null),
    minSubtotal: wholeRupees('Minimum order').nullable().default(null),
    startsAt: optionalDate,
    endsAt: optionalDate,
    usageLimit: z.coerce
      .number({ message: 'Usage limit must be a number' })
      .int('Usage limit must be a whole number')
      .min(1, 'Usage limit must be at least 1')
      .nullable()
      .default(null),
    oncePerCustomer: z.boolean().default(false),
    firstOrderOnly: z.boolean().default(false),
    signedInOnly: z.boolean().default(false),
    showInPopup: z.boolean().default(false),
    isActive: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    if (value.discountType === 'percent' && value.value > 100) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'A percent discount is 1–100' });
    }
    if (value.discountType === 'fixed' && value.maxDiscount !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxDiscount'],
        message: 'A maximum only applies to percent discounts',
      });
    }
    if (value.startsAt && value.endsAt && value.endsAt <= value.startsAt) {
      ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'End must be after the start' });
    }
  });

export type UpsertCouponInput = z.infer<typeof upsertCouponBodySchema>;
