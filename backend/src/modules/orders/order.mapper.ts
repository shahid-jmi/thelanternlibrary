import { httpUrlOrNull } from '../../common/validation/httpUrl.js';
import type { Types } from 'mongoose';
import type { ReturnSettings } from '../settings/settings.model.js';
import {
  DEFAULT_SHIPPING_CLASS,
  type ItemType,
  type ShippingClass,
} from '../../common/constants/catalog.js';
import { razorpayEnabled } from '../payments/razorpay.client.js';
import type { ShippingZone } from './countries.js';
import type {
  DeliveryRegion,
  DeliverySpeed,
  GatewayPayment,
  InternalNote,
  OrderChannel,
  OrderItem,
  OrderLean,
  OrderPersonalization,
  OrderStatus,
  PaymentMethod,
  PaymentPlan,
  PaymentStatus,
  ReturnRequest,
  Shipment,
  StatusEvent,
} from './order.model.js';

export interface OrderItemDto {
  itemType: ItemType;
  itemId: Types.ObjectId;
  title: string;
  subtitle: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  coverImageUrl: string | null;
  shippingClass: ShippingClass;
  stockDeducted: boolean;
  personalization: OrderPersonalization | null;
}

export interface AdminOrderDto {
  _id: Types.ObjectId;
  orderNumber: string;
  channel: OrderChannel;
  items: OrderItemDto[];
  itemCount: number;
  subtotal: number;
  discount: number;
  couponCode: string | null;
  deliveryCharge: number;
  paymentPlan: PaymentPlan;
  codFee: number;
  giftWrap: boolean;
  giftWrapFee: number;
  giftNote: string | null;
  giftCardCode: string | null;
  giftCardAmount: number;
  total: number;
  deliveryRegion: DeliveryRegion;
  deliverySpeed: DeliverySpeed;
  deliveryZone: ShippingZone | null;
  deliveryEstimate: string;
  customerId: Types.ObjectId | null;
  customerName: string;
  customerPhone: string;
  customerAltPhone: string | null;
  customerEmail: string | null;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  note: string | null;
  status: OrderStatus;
  statusHistory: StatusEvent[];
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paidAt: Date | null;
  gateway: GatewayPayment | null;
  expiresAt: Date | null;
  stockPending: boolean;
  shipment: Shipment;
  internalNotes: InternalNote[];
  needsAttention: boolean;
  attentionReason: string | null;
  returnRequest: ReturnRequest | null;
  receiptNumber: string | null;
  receiptGeneratedAt: Date | null;
  isLegacy: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// What the customer sees right after placing an order. Admin-only details
// are left out.
export interface PublicOrderDto {
  _id: Types.ObjectId;
  orderNumber: string;
  items: Array<
    Pick<
      OrderItemDto,
      'itemType' | 'title' | 'subtitle' | 'unitPrice' | 'quantity' | 'lineTotal'
    > & {
      // The message itself stays private; this only says the line has one.
      hasPersonalization: boolean;
    }
  >;
  subtotal: number;
  discount: number;
  couponCode: string | null;
  deliveryCharge: number;
  paymentPlan: PaymentPlan;
  codFee: number;
  giftWrap: boolean;
  giftWrapFee: number;
  giftNote: string | null;
  giftCardCode: string | null;
  giftCardAmount: number;
  total: number;
  deliverySpeed: DeliverySpeed;
  deliveryZone: ShippingZone | null;
  deliveryEstimate: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: Date;
}

// Fields single-book orders had before the multi-item rework. The migration
// script converts them, but reading them here too means the admin panel
// keeps working if the new code is deployed before the migration runs.
interface LegacyOrderFields {
  book?: Types.ObjectId | { _id: Types.ObjectId } | null;
  bookTitle?: string;
  bookAuthor?: string;
  price?: number;
  invoiceNumber?: string | null;
  invoiceGeneratedAt?: Date | null;
}

type StoredOrder = OrderLean & LegacyOrderFields;

const LEGACY_STATUS: Record<string, { status: OrderStatus; paymentStatus: PaymentStatus }> = {
  pending: { status: 'placed', paymentStatus: 'unpaid' },
  paid: { status: 'delivered', paymentStatus: 'paid' },
  cancelled: { status: 'cancelled', paymentStatus: 'unpaid' },
};

const EMPTY_SHIPMENT: Shipment = {
  courier: null,
  trackingNumber: null,
  trackingUrl: null,
  shippedAt: null,
  deliveredAt: null,
};

export const normalizeOrder = (raw: StoredOrder): OrderLean => {
  if (Array.isArray(raw.items) && raw.items.length > 0) return raw;

  // An unmigrated single-book order.
  const legacyStatus = LEGACY_STATUS[raw.status as string] ?? LEGACY_STATUS.pending!;
  const price = raw.price ?? 0;
  const bookId =
    raw.book && '_id' in raw.book ? raw.book._id : ((raw.book as Types.ObjectId | null) ?? raw._id);
  const item: OrderItem = {
    itemType: 'book',
    item: bookId,
    title: raw.bookTitle ?? 'Unknown book',
    subtitle: raw.bookAuthor ?? '',
    unitPrice: price,
    quantity: 1,
    lineTotal: price,
    coverImageUrl: null,
    shippingClass: DEFAULT_SHIPPING_CLASS,
    stockDeducted: false,
  };
  const deliveryCharge = raw.deliveryCharge ?? 0;

  return {
    ...raw,
    orderNumber: raw.orderNumber ?? `LEGACY-${raw._id.toString().slice(-6).toUpperCase()}`,
    channel: 'whatsapp',
    items: [item],
    subtotal: price,
    discount: 0,
    couponCode: null,
    deliveryCharge,
    paymentPlan: 'prepaid',
    codFee: 0,
    giftWrap: false,
    giftWrapFee: 0,
    giftNote: null,
    giftCardCode: null,
    giftCardAmount: 0,
    returnRequest: null,
    total: price + deliveryCharge,
    status: legacyStatus.status,
    paymentStatus: legacyStatus.paymentStatus,
    statusHistory: raw.statusHistory ?? [],
    shipment: raw.shipment ?? EMPTY_SHIPMENT,
    internalNotes: raw.internalNotes ?? [],
    receipt: raw.invoiceNumber
      ? {
          number: raw.invoiceNumber,
          generatedAt: raw.invoiceGeneratedAt ?? raw.updatedAt,
          store: {
            name: 'The Lantern Library',
            address: 'Srinagar, Kashmir',
            phone: '',
            email: null,
          },
        }
      : null,
    isLegacy: true,
  };
};

// A tracking link saved before only http(s) was allowed never reaches a
// page or email: the customer's "Track" button would run it.
const safeShipment = (shipment: Shipment | null | undefined): Shipment => {
  const value = shipment ?? EMPTY_SHIPMENT;
  return { ...value, trackingUrl: httpUrlOrNull(value.trackingUrl) };
};

const toItemDto = (item: OrderItem): OrderItemDto => ({
  itemType: item.itemType,
  itemId: item.item,
  title: item.title,
  subtitle: item.subtitle ?? '',
  unitPrice: item.unitPrice,
  quantity: item.quantity,
  lineTotal: item.lineTotal,
  coverImageUrl: item.coverImageUrl ?? null,
  shippingClass: item.shippingClass ?? DEFAULT_SHIPPING_CLASS,
  stockDeducted: item.stockDeducted ?? false,
  personalization: item.personalization ?? null,
});

export const toAdminOrderDto = (stored: StoredOrder): AdminOrderDto => {
  const order = normalizeOrder(stored);
  const items = order.items.map(toItemDto);
  return {
    _id: order._id,
    orderNumber: order.orderNumber,
    channel: order.channel ?? 'whatsapp',
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: order.subtotal,
    discount: order.discount ?? 0,
    couponCode: order.couponCode ?? null,
    deliveryCharge: order.deliveryCharge ?? 0,
    paymentPlan: order.paymentPlan ?? 'prepaid',
    codFee: order.codFee ?? 0,
    giftWrap: order.giftWrap ?? false,
    giftWrapFee: order.giftWrapFee ?? 0,
    giftNote: order.giftNote ?? null,
    giftCardCode: order.giftCardCode ?? null,
    giftCardAmount: order.giftCardAmount ?? 0,
    total: order.total,
    deliveryRegion: order.deliveryRegion ?? 'domestic',
    deliverySpeed: order.deliverySpeed ?? 'standard',
    deliveryZone: order.deliveryZone ?? null,
    deliveryEstimate: order.deliveryEstimate ?? '',
    customerId: order.customer ?? null,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerAltPhone: order.customerAltPhone ?? null,
    customerEmail: order.customerEmail ?? null,
    addressLine: order.addressLine,
    locality: order.locality,
    city: order.city,
    state: order.state,
    pincode: order.pincode,
    country: order.country ?? 'IN',
    note: order.note ?? null,
    status: order.status,
    statusHistory: order.statusHistory ?? [],
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod ?? null,
    paidAt: order.paidAt ?? null,
    gateway: order.gateway ?? null,
    expiresAt: order.expiresAt ?? null,
    stockPending: order.stockPending ?? false,
    shipment: safeShipment(order.shipment),
    internalNotes: order.internalNotes ?? [],
    needsAttention: order.needsAttention ?? false,
    attentionReason: order.attentionReason ?? null,
    returnRequest: order.returnRequest ?? null,
    receiptNumber: order.receipt?.number ?? null,
    receiptGeneratedAt: order.receipt?.generatedAt ?? null,
    isLegacy: order.isLegacy ?? false,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
};

export const toPublicOrderDto = (stored: StoredOrder): PublicOrderDto => {
  const order = normalizeOrder(stored);
  return {
    _id: order._id,
    orderNumber: order.orderNumber,
    items: order.items.map((item) => ({
      itemType: item.itemType,
      title: item.title,
      subtitle: item.subtitle ?? '',
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
      hasPersonalization: Boolean(item.personalization),
    })),
    subtotal: order.subtotal,
    discount: order.discount ?? 0,
    couponCode: order.couponCode ?? null,
    deliveryCharge: order.deliveryCharge ?? 0,
    paymentPlan: order.paymentPlan ?? 'prepaid',
    codFee: order.codFee ?? 0,
    giftWrap: order.giftWrap ?? false,
    giftWrapFee: order.giftWrapFee ?? 0,
    giftNote: order.giftNote ?? null,
    giftCardCode: order.giftCardCode ?? null,
    giftCardAmount: order.giftCardAmount ?? 0,
    total: order.total,
    deliverySpeed: order.deliverySpeed ?? 'standard',
    deliveryZone: order.deliveryZone ?? null,
    deliveryEstimate: order.deliveryEstimate ?? '',
    status: order.status,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt,
  };
};

// What a signed-in customer sees about their own order: no internal notes,
// no admin emails, no stock bookkeeping.
export interface CustomerOrderDto {
  _id: Types.ObjectId;
  orderNumber: string;
  items: Array<
    Pick<
      OrderItemDto,
      | 'itemType'
      | 'itemId'
      | 'title'
      | 'subtitle'
      | 'unitPrice'
      | 'quantity'
      | 'lineTotal'
      | 'coverImageUrl'
      | 'personalization'
    >
  >;
  subtotal: number;
  discount: number;
  couponCode: string | null;
  deliveryCharge: number;
  paymentPlan: PaymentPlan;
  codFee: number;
  giftWrap: boolean;
  giftWrapFee: number;
  giftNote: string | null;
  giftCardCode: string | null;
  giftCardAmount: number;
  total: number;
  deliverySpeed: DeliverySpeed;
  deliveryZone: ShippingZone | null;
  deliveryEstimate: string;
  customerName: string;
  customerPhone: string;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  status: OrderStatus;
  timeline: Array<{ status: OrderStatus; at: Date }>;
  paymentStatus: PaymentStatus;
  // Online orders awaiting payment: when the held stock is released.
  expiresAt: Date | null;
  shipment: Pick<
    Shipment,
    'courier' | 'trackingNumber' | 'trackingUrl' | 'shippedAt' | 'deliveredAt'
  >;
  receiptAvailable: boolean;
  returnRequest: Omit<ReturnRequest, 'resolvedByEmail'> | null;
  // What the customer can do with the order right now.
  canCancel: boolean;
  canRequestReturn: boolean;
  // An online order the customer can still pay for through Razorpay.
  canPayOnline: boolean;
  createdAt: Date;
}

// Customers may cancel until the shop starts packing.
export const CUSTOMER_CANCELLABLE_STATUSES: OrderStatus[] = ['awaiting_payment', 'placed'];
export const customerCanCancel = (order: Pick<OrderLean, 'status'>): boolean =>
  CUSTOMER_CANCELLABLE_STATUSES.includes(order.status);

// The shop's returns settings, as far as deciding who may ask for one.
export type ReturnPolicy = Pick<ReturnSettings, 'enabled' | 'windowDays'>;

export const customerCanRequestReturn = (
  order: Pick<OrderLean, 'status' | 'shipment' | 'returnRequest'>,
  policy: ReturnPolicy,
  now = Date.now()
): boolean => {
  if (!policy.enabled) return false;
  if (order.status !== 'delivered' || order.returnRequest) return false;
  const deliveredAt = order.shipment?.deliveredAt;
  if (!deliveredAt) return false;
  return now - new Date(deliveredAt).getTime() <= policy.windowDays * 24 * 60 * 60 * 1000;
};

export const toCustomerOrderDto = (
  stored: StoredOrder,
  returnPolicy: ReturnPolicy
): CustomerOrderDto => {
  const order = normalizeOrder(stored);
  return {
    _id: order._id,
    orderNumber: order.orderNumber,
    items: order.items.map((item) => ({
      itemType: item.itemType,
      itemId: item.item,
      title: item.title,
      subtitle: item.subtitle ?? '',
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
      coverImageUrl: item.coverImageUrl ?? null,
      personalization: item.personalization ?? null,
    })),
    subtotal: order.subtotal,
    discount: order.discount ?? 0,
    couponCode: order.couponCode ?? null,
    deliveryCharge: order.deliveryCharge ?? 0,
    paymentPlan: order.paymentPlan ?? 'prepaid',
    codFee: order.codFee ?? 0,
    giftWrap: order.giftWrap ?? false,
    giftWrapFee: order.giftWrapFee ?? 0,
    giftNote: order.giftNote ?? null,
    giftCardCode: order.giftCardCode ?? null,
    giftCardAmount: order.giftCardAmount ?? 0,
    total: order.total,
    deliverySpeed: order.deliverySpeed ?? 'standard',
    deliveryZone: order.deliveryZone ?? null,
    deliveryEstimate: order.deliveryEstimate ?? '',
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    addressLine: order.addressLine,
    locality: order.locality,
    city: order.city,
    state: order.state,
    pincode: order.pincode,
    country: order.country ?? 'IN',
    status: order.status,
    timeline: (order.statusHistory ?? []).map((entry) => ({ status: entry.status, at: entry.at })),
    paymentStatus: order.paymentStatus,
    expiresAt: order.expiresAt ?? null,
    shipment: safeShipment(order.shipment),
    receiptAvailable: order.paymentStatus !== 'unpaid',
    returnRequest: order.returnRequest
      ? {
          reason: order.returnRequest.reason,
          details: order.returnRequest.details,
          requestedAt: order.returnRequest.requestedAt,
          status: order.returnRequest.status,
          resolvedAt: order.returnRequest.resolvedAt,
          resolutionNote: order.returnRequest.resolutionNote,
        }
      : null,
    canCancel: customerCanCancel(order),
    canRequestReturn: customerCanRequestReturn(order, returnPolicy),
    canPayOnline:
      order.status === 'awaiting_payment' && Boolean(order.gateway?.orderId) && razorpayEnabled(),
    createdAt: order.createdAt,
  };
};
