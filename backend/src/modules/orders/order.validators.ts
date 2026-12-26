import { z } from 'zod';
import { objectId } from '../../common/validation/objectId.js';
import { ITEM_TYPES } from '../../common/constants/catalog.js';
import {
  DELIVERY_SPEEDS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_PLANS,
  PAYMENT_STATUSES,
  RETURN_REASONS,
} from './order.model.js';
import { addressRegionFields, checkAddressRegion } from '../../common/validation/address.js';
import { checkPhone } from '../../common/validation/phone.js';
import { httpUrlField } from '../../common/validation/httpUrl.js';
import { MAX_DELIVERY_CHARGE } from '../../common/validation/pricing.js';
import { couponCodeInput } from '../coupons/coupon.validators.js';
import { lineIdInput, personalizationInput } from '../../common/validation/personalization.js';

export const MAX_ORDER_LINES = 20;
export const MAX_LINE_QUANTITY = 20;
export const GIFT_NOTE_MAX_LENGTH = 300;

export const orderIdParamsSchema = z.object({
  id: objectId('Invalid order id'),
});

// The private link token a guest uses to view their order (base64url, 32 chars).
export const orderTokenQuerySchema = z.object({
  token: z
    .string({ message: 'token is required' })
    .regex(/^[A-Za-z0-9_-]{20,100}$/, 'Invalid order link'),
});

const orderLineSchema = z.object({
  itemType: z.enum(ITEM_TYPES, { message: 'Item type must be "book" or "product"' }),
  itemId: objectId('Invalid item id'),
  quantity: z.coerce
    .number({ message: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(MAX_LINE_QUANTITY, `You can order at most ${MAX_LINE_QUANTITY} of one item`),
  // Only on personalized lines (see common/constants/personalization.ts).
  lineId: lineIdInput.optional(),
  personalization: personalizationInput.optional(),
});

const orderLinesSchema = z
  .array(orderLineSchema, { message: 'Add at least one item' })
  .min(1, 'Add at least one item')
  .max(MAX_ORDER_LINES, `An order can have at most ${MAX_ORDER_LINES} different items`)
  // The quote folds repeated lines of an item into one, so the per-item cap
  // applies to their sum: twenty lines of 20 would otherwise be 400 copies.
  // A personalized line is always one copy (see mergeLines in order.quote.ts).
  .superRefine((lines, ctx) => {
    const totals = new Map<string, number>();
    lines.forEach((line, index) => {
      const key = `${line.itemType}:${line.itemId}`;
      const total = (totals.get(key) ?? 0) + (line.personalization ? 1 : line.quantity);
      totals.set(key, total);
      if (
        total > MAX_LINE_QUANTITY &&
        total - (line.personalization ? 1 : line.quantity) <= MAX_LINE_QUANTITY
      ) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'quantity'],
          message: `You can order at most ${MAX_LINE_QUANTITY} of one item`,
        });
      }
    });
  });

// Before multi-item orders, the storefront sent a single `book` id. Accept
// that shape too, so an older frontend build keeps working during a deploy.
const withLegacyBook = (value: unknown): unknown => {
  if (value && typeof value === 'object' && !('items' in value) && 'book' in value) {
    const { book, ...rest } = value as Record<string, unknown>;
    return { ...rest, items: [{ itemType: 'book', itemId: book, quantity: 1 }] };
  }
  return value;
};

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} is too long`)
    .optional()
    .transform((value) => (value ? value : undefined));

const deliverySpeedInput = z
  .enum(DELIVERY_SPEEDS, { message: 'Choose standard or express delivery' })
  .default('standard');

const paymentPlanInput = z
  .enum(PAYMENT_PLANS, { message: 'Choose how you will pay' })
  .default('prepaid');

export const createOrderBodySchema = z.preprocess(
  withLegacyBook,
  z
    .object({
      items: orderLinesSchema,
      customerName: z.string().trim().min(1, 'Name is required').max(120, 'Name is too long'),
      customerPhone: z
        .string()
        .trim()
        .min(1, 'Phone number is required')
        .max(30, 'Phone number is too long'),
      customerAltPhone: optionalText(30, 'Alternate phone number'),
      // Required: it carries the confirmation, receipt and shipping emails,
      // and for guests the link back to their order.
      customerEmail: z
        .string({ message: 'Email is required' })
        .trim()
        .toLowerCase()
        .min(1, 'Email is required')
        .email('Enter a valid email address')
        .max(254, 'Email is too long'),
      addressLine: z.string().trim().min(1, 'Address is required').max(500, 'Address is too long'),
      locality: z
        .string()
        .trim()
        .min(1, 'Locality / area is required')
        .max(120, 'Locality / area is too long'),
      city: z.string().trim().min(1, 'City is required').max(120, 'City is too long'),
      ...addressRegionFields,
      note: optionalText(500, 'Note'),
      couponCode: couponCodeInput,
      paymentPlan: paymentPlanInput,
      deliverySpeed: deliverySpeedInput,
      // "Email me about new arrivals and gatherings" at checkout.
      newsletter: z.boolean().optional(),
      giftWrap: z.boolean().default(false),
      giftNote: optionalText(GIFT_NOTE_MAX_LENGTH, 'Gift note'),
      giftCardCode: optionalText(30, 'Gift card code'),
    })
    .superRefine((order, ctx) => {
      checkAddressRegion(order, ctx);
      checkPhone(order, ctx);
    })
);

export const quoteOrderBodySchema = z
  .object({
    items: orderLinesSchema,
    // India: without a state the quote has no delivery charge yet. Abroad the
    // country is enough.
    country: addressRegionFields.country,
    state: addressRegionFields.state,
    pincode: addressRegionFields.pincode,
    couponCode: couponCodeInput,
    paymentPlan: paymentPlanInput,
    deliverySpeed: deliverySpeedInput,
    giftWrap: z.boolean().default(false),
    giftCardCode: optionalText(30, 'Gift card code'),
  })
  .superRefine((quote, ctx) => checkAddressRegion(quote, ctx, { requireComplete: false }));

export const ORDER_VIEWS = [
  'all',
  'to_ship',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
  'attention',
  'unpaid',
  // Online orders still waiting for payment, and those that never got it.
  'awaiting_payment',
  'expired',
] as const;
export type OrderView = (typeof ORDER_VIEWS)[number];

export const listAdminOrdersQuerySchema = z.object({
  view: z.enum(ORDER_VIEWS, { message: 'Invalid order view' }).default('all'),
  search: z
    .string()
    .trim()
    .min(1, 'search must be between 1 and 100 characters')
    .max(100, 'search must be between 1 and 100 characters')
    .optional(),
  sort: z
    .enum(['newest', 'oldest'], { message: 'sort must be "newest" or "oldest"' })
    .default('newest'),
  page: z.coerce.number().int().min(1, 'page must be at least 1').default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1, 'pageSize must be between 1 and 100')
    .max(100, 'pageSize must be between 1 and 100')
    .default(25),
});

const shortText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} is too long`)
    .optional()
    .transform((value) => (value ? value : null));

export const updateOrderStatusBodySchema = z
  .object({
    status: z.enum(ORDER_STATUSES, { message: 'Invalid order status' }),
    courier: shortText(80, 'Courier name'),
    trackingNumber: shortText(80, 'Tracking number'),
    trackingUrl: z
      .union([z.literal(''), httpUrlField('Tracking link')])
      .optional()
      .transform((value) => (value ? value : null)),
    note: shortText(300, 'Note'),
  })
  .refine((data) => data.status !== 'shipped' || Boolean(data.courier), {
    message: 'Courier name is required when marking an order shipped',
    path: ['courier'],
  })
  .refine((data) => data.status !== 'shipped' || Boolean(data.trackingNumber), {
    message: 'Tracking number is required when marking an order shipped',
    path: ['trackingNumber'],
  });

export const updatePaymentBodySchema = z
  .object({
    paymentStatus: z.enum(PAYMENT_STATUSES, { message: 'Invalid payment status' }),
    method: z.enum(PAYMENT_METHODS, { message: 'Invalid payment method' }).optional(),
    note: shortText(300, 'Note'),
    // Online payments: how much to send back (whole rupees). Default: all of it.
    refundAmount: z.coerce.number().int().min(1, 'Refund at least ₹1').optional(),
  })
  .refine((data) => data.paymentStatus !== 'paid' || data.method !== undefined, {
    message: 'Payment method is required when marking an order paid',
    path: ['method'],
  });

export const updateDeliveryChargeBodySchema = z.object({
  deliveryCharge: z.coerce
    .number({ message: 'Delivery charge must be a number' })
    .int('Delivery charge must be a whole number of rupees')
    .min(0, 'Delivery charge must be a positive number')
    .max(
      MAX_DELIVERY_CHARGE,
      `Delivery charge must be at most ₹${MAX_DELIVERY_CHARGE.toLocaleString('en-IN')}`
    ),
});

export const addOrderNoteBodySchema = z.object({
  text: z.string().trim().min(1, 'Note cannot be empty').max(1000, 'Note is too long'),
});

export const resolveAttentionBodySchema = z.object({
  // Clear the flag without taking stock (e.g. the copy was sourced outside
  // the tracked inventory).
  skipStock: z.boolean().optional().default(false),
  note: shortText(300, 'Note'),
});

export type CreateOrderInput = z.infer<typeof createOrderBodySchema>;
export type OrderTokenQuery = z.infer<typeof orderTokenQuerySchema>;
const optionalNote = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters`)
    .optional()
    .transform((value) => value || null);

export const cancelMyOrderBodySchema = z.object({
  reason: optionalNote(300),
});

export const requestReturnBodySchema = z.object({
  reason: z.enum(RETURN_REASONS, { message: 'Choose a reason' }),
  details: z.string().trim().max(1000, 'Keep it under 1000 characters').default(''),
});

export const resolveReturnBodySchema = z.object({
  decision: z.enum(['approved', 'declined'], { message: 'Approve or decline the request' }),
  note: optionalNote(500),
});

export type CancelMyOrderInput = z.infer<typeof cancelMyOrderBodySchema>;
export type RequestReturnInput = z.infer<typeof requestReturnBodySchema>;
export type ResolveReturnInput = z.infer<typeof resolveReturnBodySchema>;
export type QuoteOrderInput = z.infer<typeof quoteOrderBodySchema>;
export type OrderLineInput = z.infer<typeof orderLineSchema>;
export type ListAdminOrdersQuery = z.infer<typeof listAdminOrdersQuerySchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusBodySchema>;
export type UpdatePaymentInput = z.infer<typeof updatePaymentBodySchema>;
export type UpdateDeliveryChargeInput = z.infer<typeof updateDeliveryChargeBodySchema>;
export type AddOrderNoteInput = z.infer<typeof addOrderNoteBodySchema>;
export type ResolveAttentionInput = z.infer<typeof resolveAttentionBodySchema>;

export const paymentProofBodySchema = z.object({
  razorpay_order_id: z.string().trim().min(1).max(100),
  razorpay_payment_id: z.string().trim().min(1).max(100),
  razorpay_signature: z.string().trim().min(1).max(200),
});

// The private link token is optional here: signed-in customers don't need it.
export const optionalTokenQuerySchema = z.object({
  token: z
    .string()
    .regex(/^[A-Za-z0-9_-]{20,100}$/, 'Invalid order link')
    .optional(),
});
