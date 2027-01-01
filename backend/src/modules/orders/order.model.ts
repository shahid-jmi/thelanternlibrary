import mongoose, { Schema, type Types } from 'mongoose';
import {
  ITEM_TYPES,
  SHIPPING_CLASSES,
  type ItemType,
  type ShippingClass,
} from '../../common/constants/catalog.js';
import type { StoreDetails } from '../settings/settings.model.js';
import { SHIPPING_ZONES, type ShippingZone } from './countries.js';

// The message the customer wrote for a personalized line, and what the
// product called it ("Your letter", "Name to engrave"; null = "Your message").
export interface OrderPersonalization {
  label: string | null;
  message: string;
}

// Delivery progress. Payment is tracked separately (paymentStatus), so a
// placed order can be unpaid (cash on delivery, or an old WhatsApp order) or paid.
export const ORDER_STATUSES = [
  // Online checkout: the order exists and its stock is held while the
  // customer pays. Becomes "placed" once paid, or "expired" if the payment
  // window runs out.
  'awaiting_payment',
  // Never paid; the held stock went back on the shelf.
  'expired',
  'placed',
  'packed',
  'shipped',
  'delivered',
  // Parcel came back (wrong address, refused, not collected). Can be
  // re-shipped or cancelled from here.
  'returned',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

// How a payment was made: recorded by an admin, or 'online' through the gateway.
export const PAYMENT_METHODS = [
  'upi',
  'bank_transfer',
  'cash',
  'card',
  'gift_card',
  // Paid on the site through the payment gateway.
  'online',
  'other',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

// How the order is paid. "online" = through the payment gateway on the site
// (stock is held when the order is placed). "whatsapp" = not through the
// gateway: cash on delivery, paid in full by gift card, or an old order from
// when payment was arranged over WhatsApp (stock is taken when the payment is
// recorded). The name is kept for existing orders.
export const ORDER_CHANNELS = ['whatsapp', 'online'] as const;
export type OrderChannel = (typeof ORDER_CHANNELS)[number];

// How the customer pays. "prepaid" = before shipping (online, or a gift card);
// "cod" = cash to the courier on delivery, so it ships unpaid.
export const PAYMENT_PLANS = ['prepaid', 'cod'] as const;
export type PaymentPlan = (typeof PAYMENT_PLANS)[number];

export const RETURN_REASONS = [
  'damaged',
  'wrong_item',
  'not_as_described',
  'changed_mind',
  'other',
] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

export const RETURN_REQUEST_STATUSES = ['requested', 'approved', 'declined'] as const;
export type ReturnRequestStatus = (typeof RETURN_REQUEST_STATUSES)[number];

// A customer's request to return a delivered order. The shop approves or
// declines it; an approved return comes back as status "returned" and is
// refunded by marking the payment refunded.
export interface ReturnRequest {
  reason: ReturnReason;
  details: string;
  requestedAt: Date;
  status: ReturnRequestStatus;
  resolvedAt: Date | null;
  // Shown to the customer with the decision.
  resolutionNote: string | null;
  resolvedByEmail: string | null;
}

export const DELIVERY_REGIONS = ['local', 'domestic', 'international'] as const;
export type DeliveryRegion = (typeof DELIVERY_REGIONS)[number];

// Express costs extra and arrives sooner; the admin turns it on per region.
export const DELIVERY_SPEEDS = ['standard', 'express'] as const;
export type DeliverySpeed = (typeof DELIVERY_SPEEDS)[number];

// A snapshot of the item at order time, so history and receipts stay correct
// even if the book/product is later edited or deleted.
export interface OrderItem {
  itemType: ItemType;
  item: Types.ObjectId;
  title: string;
  subtitle: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  coverImageUrl: string | null;
  shippingClass: ShippingClass;
  // Whether this line's copies were taken out of stock (only tracked items
  // are), so a cancellation puts back exactly what was taken.
  stockDeducted: boolean;
  // Only on personalized lines; null or absent otherwise.
  personalization?: OrderPersonalization | null;
}

export interface StatusEvent {
  status: OrderStatus;
  at: Date;
  byEmail: string | null;
  note: string | null;
}

export interface InternalNote {
  text: string;
  byEmail: string | null;
  at: Date;
}

export interface Shipment {
  courier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
}

export interface PaymentAttempt {
  paymentId: string;
  status: string;
  method: string | null;
  errorCode: string | null;
  errorDescription: string | null;
  at: Date;
}

// The payment gateway's side of an online order. Filled in by the payment
// integration; null for orders not paid through the gateway.
export interface GatewayPayment {
  provider: 'razorpay';
  // The gateway's own order id, created for this order's total.
  orderId: string | null;
  // The payment that settled the order.
  paymentId: string | null;
  // Amount in paise, as sent to the gateway.
  amount: number;
  attempts: PaymentAttempt[];
}

export interface Receipt {
  number: string;
  generatedAt: Date;
  // Store details as they were when the receipt was issued.
  store: StoreDetails;
}

export interface OrderAttrs {
  orderNumber: string;
  channel: OrderChannel;
  items: OrderItem[];
  subtotal: number;
  // Taken off the subtotal by a coupon; total = subtotal − discount + delivery.
  discount: number;
  // The coupon code used, as it was typed into the order (a snapshot).
  couponCode: string | null;
  deliveryCharge: number;
  paymentPlan: PaymentPlan;
  // Extra charged for cash on delivery (0 for prepaid); part of the total.
  codFee: number;
  // Gift wrapping asked for, and what it cost (part of the total).
  giftWrap: boolean;
  giftWrapFee: number;
  // A message to include in the parcel, written by the customer. Free.
  giftNote: string | null;
  // A gift card that paid part of the total, and how much (taken off it).
  giftCardCode: string | null;
  giftCardAmount: number;
  total: number;
  deliveryRegion: DeliveryRegion;
  deliverySpeed: DeliverySpeed;
  // Abroad: the shipping zone it was priced by. null within India.
  deliveryZone: ShippingZone | null;
  deliveryEstimate: string;
  // The customer's account; null for guest orders.
  customer: Types.ObjectId | null;
  customerName: string;
  customerPhone: string;
  customerAltPhone?: string;
  customerEmail?: string;
  addressLine: string;
  locality: string;
  city: string;
  // In India: one of INDIAN_STATES. Abroad: the state, province or region
  // as typed (may be blank).
  state: string;
  // A 6-digit pincode in India; abroad, the postal code (may be blank).
  pincode: string;
  // ISO 3166-1 alpha-2 code; 'IN' for orders placed before this existed.
  country: string;
  note?: string;
  status: OrderStatus;
  statusHistory: StatusEvent[];
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paidAt: Date | null;
  gateway: GatewayPayment | null;
  // Online orders only: when held stock is released if the order is still
  // unpaid. null once paid, cancelled or expired.
  expiresAt: Date | null;
  // SHA-256 of the private link token that lets a guest view this order.
  // The token itself is only ever shown to the customer, never stored.
  accessTokenHash: string | null;
  // Payment was recorded but there wasn't enough stock to take for it; the
  // order sits in "needs attention" until an admin resolves it.
  stockPending: boolean;
  shipment: Shipment;
  internalNotes: InternalNote[];
  needsAttention: boolean;
  attentionReason: string | null;
  receipt: Receipt | null;
  returnRequest: ReturnRequest | null;
  // Orders placed before multi-item orders existed (migrated).
  isLegacy: boolean;
}

export interface OrderLean extends OrderAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const orderPersonalizationSchema = new Schema<OrderPersonalization>(
  {
    label: { type: String, default: null },
    message: { type: String, required: true },
  },
  { _id: false }
);

const orderItemSchema = new Schema<OrderItem>(
  {
    itemType: { type: String, enum: ITEM_TYPES, required: true },
    item: { type: Schema.Types.ObjectId, required: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true, default: '' },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
    coverImageUrl: { type: String, default: null },
    shippingClass: { type: String, enum: SHIPPING_CLASSES, required: true },
    stockDeducted: { type: Boolean, default: false },
    personalization: { type: orderPersonalizationSchema, default: null },
  },
  { _id: false }
);

const statusEventSchema = new Schema<StatusEvent>(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    at: { type: Date, required: true },
    byEmail: { type: String, default: null },
    note: { type: String, default: null },
  },
  { _id: false }
);

const internalNoteSchema = new Schema<InternalNote>(
  {
    text: { type: String, required: true, trim: true },
    byEmail: { type: String, default: null },
    at: { type: Date, required: true },
  },
  { _id: false }
);

const paymentAttemptSchema = new Schema<PaymentAttempt>(
  {
    paymentId: { type: String, required: true },
    status: { type: String, required: true },
    method: { type: String, default: null },
    errorCode: { type: String, default: null },
    errorDescription: { type: String, default: null },
    at: { type: Date, required: true },
  },
  { _id: false }
);

const gatewayPaymentSchema = new Schema<GatewayPayment>(
  {
    provider: { type: String, enum: ['razorpay'], required: true },
    orderId: { type: String, default: null },
    paymentId: { type: String, default: null },
    amount: { type: Number, required: true, min: 0 },
    attempts: { type: [paymentAttemptSchema], default: [] },
  },
  { _id: false }
);

const orderSchema = new Schema<OrderAttrs>(
  {
    orderNumber: { type: String, required: true, unique: true },
    channel: { type: String, enum: ORDER_CHANNELS, default: 'whatsapp' },
    items: {
      type: [orderItemSchema],
      validate: [(items: OrderItem[]) => items.length > 0, 'An order needs at least one item'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, default: null },
    deliveryCharge: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    deliveryRegion: { type: String, enum: DELIVERY_REGIONS, default: 'domestic' },
    deliverySpeed: { type: String, enum: DELIVERY_SPEEDS, default: 'standard' },
    deliveryZone: { type: String, enum: [...SHIPPING_ZONES, null], default: null },
    deliveryEstimate: { type: String, default: '' },
    customer: { type: Schema.Types.ObjectId, ref: 'Customer', default: null },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    customerAltPhone: { type: String, trim: true },
    customerEmail: { type: String, trim: true, lowercase: true },
    addressLine: { type: String, required: true, trim: true },
    locality: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    // Checked by the validators: an Indian state in India, free text abroad.
    state: { type: String, trim: true, default: '' },
    pincode: { type: String, trim: true, default: '' },
    country: { type: String, default: 'IN' },
    note: { type: String, trim: true },
    status: { type: String, enum: ORDER_STATUSES, default: 'placed', required: true },
    statusHistory: { type: [statusEventSchema], default: [] },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid', required: true },
    paymentMethod: { type: String, enum: [...PAYMENT_METHODS, null], default: null },
    paidAt: { type: Date, default: null },
    gateway: { type: gatewayPaymentSchema, default: null },
    expiresAt: { type: Date, default: null },
    accessTokenHash: { type: String, default: null },
    stockPending: { type: Boolean, default: false },
    shipment: {
      courier: { type: String, trim: true, default: null },
      trackingNumber: { type: String, trim: true, default: null },
      trackingUrl: { type: String, trim: true, default: null },
      shippedAt: { type: Date, default: null },
      deliveredAt: { type: Date, default: null },
    },
    internalNotes: { type: [internalNoteSchema], default: [] },
    needsAttention: { type: Boolean, default: false },
    attentionReason: { type: String, default: null },
    receipt: {
      type: new Schema<Receipt>(
        {
          number: { type: String, required: true },
          generatedAt: { type: Date, required: true },
          store: {
            name: { type: String, required: true },
            address: { type: String, default: '' },
            phone: { type: String, default: '' },
            email: { type: String, default: null },
          },
        },
        { _id: false }
      ),
      default: null,
    },
    paymentPlan: { type: String, enum: PAYMENT_PLANS, default: 'prepaid' },
    codFee: { type: Number, default: 0, min: 0 },
    giftWrap: { type: Boolean, default: false },
    giftWrapFee: { type: Number, default: 0, min: 0 },
    giftNote: { type: String, trim: true, default: null },
    giftCardCode: { type: String, default: null },
    giftCardAmount: { type: Number, default: 0, min: 0 },
    returnRequest: {
      type: new Schema<ReturnRequest>(
        {
          reason: { type: String, enum: RETURN_REASONS, required: true },
          details: { type: String, trim: true, default: '' },
          requestedAt: { type: Date, required: true },
          status: { type: String, enum: RETURN_REQUEST_STATUSES, default: 'requested' },
          resolvedAt: { type: Date, default: null },
          resolutionNote: { type: String, default: null },
          resolvedByEmail: { type: String, default: null },
        },
        { _id: false }
      ),
      default: null,
    },
    isLegacy: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, paidAt: -1 });
orderSchema.index({ needsAttention: 1 });
orderSchema.index({ customerPhone: 1 });
// "Has this person ordered before?" (first-order codes) also asks by email.
orderSchema.index({ customerEmail: 1 }, { sparse: true });
orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ couponCode: 1 }, { sparse: true });
orderSchema.index({ 'receipt.number': 1 }, { unique: true, sparse: true });
// The expiry job looks for unpaid online orders whose window has run out.
orderSchema.index({ status: 1, expiresAt: 1 });
orderSchema.index(
  { 'gateway.orderId': 1 },
  { unique: true, partialFilterExpression: { 'gateway.orderId': { $type: 'string' } } }
);
// The refund webhook finds an order by its Razorpay payment.
orderSchema.index(
  { 'gateway.paymentId': 1 },
  { partialFilterExpression: { 'gateway.paymentId': { $type: 'string' } } }
);
// The orders CSV and "placed today" filter by when an order was placed.
orderSchema.index({ createdAt: -1 });
orderSchema.index(
  { accessTokenHash: 1 },
  { partialFilterExpression: { accessTokenHash: { $type: 'string' } } }
);

const Order = mongoose.model('Order', orderSchema);

export default Order;
