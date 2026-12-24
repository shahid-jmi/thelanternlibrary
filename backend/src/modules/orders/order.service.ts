import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Types, type UpdateQuery } from 'mongoose';
import NotFoundError from '../../common/errors/NotFoundError.js';
import ValidationError from '../../common/errors/ValidationError.js';
import ConflictError from '../../common/errors/ConflictError.js';
import type { ErrorDetail } from '../../common/errors/AppError.js';
import logger from '../../common/utils/logger.js';
import { runInBackground } from '../../common/utils/backgroundTasks.js';
import type { Actor } from '../../common/utils/actor.js';
import { nextSequence } from '../../common/models/counter.js';
import { financialYearLabel } from '../../common/utils/dates.js';
import type { ItemType, ShippingClass } from '../../common/constants/catalog.js';
import { itemKey, loadCatalogItems, type CatalogItem } from '../catalog/catalog.service.js';
import { messageLength } from '../../common/constants/personalization.js';
import { getReturnSettings, getSettings } from '../settings/settings.service.js';
import type { CodSettings } from '../settings/settings.model.js';
import * as inventoryService from '../inventory/inventory.service.js';
import {
  sendNewOrderAlert,
  sendOrderCancelledEmail,
  sendOrderConfirmationEmail,
  sendOrderDeliveredEmail,
  sendOrderShippedEmail,
  sendPaymentReceivedEmail,
  sendReturnDecisionEmail,
  sendShopNotice,
} from './order.emails.js';
import * as orderRepository from './order.repository.js';
import {
  calculateDelivery,
  calculateInternationalDelivery,
  freeDeliveryThresholdFor,
  type DeliveryQuote,
  type DeliveryRegionKey,
} from './delivery.js';
import { HOME_COUNTRY, type ShippingZone } from './countries.js';
import {
  customerCanCancel,
  customerCanRequestReturn,
  normalizeOrder,
  toAdminOrderDto,
  toCustomerOrderDto,
  type CustomerOrderDto,
  toPublicOrderDto,
  type AdminOrderDto,
  type PublicOrderDto,
} from './order.mapper.js';
import type {
  DeliverySpeed,
  OrderAttrs,
  OrderChannel,
  OrderItem,
  OrderLean,
  OrderStatus,
  PaymentMethod,
  PaymentPlan,
} from './order.model.js';
import { UNPAID_HOLD_STATUSES } from './order.repository.js';
import type {
  CancelMyOrderInput,
  CreateOrderInput,
  ListAdminOrdersQuery,
  OrderLineInput,
  OrderView,
  QuoteOrderInput,
  RequestReturnInput,
  ResolveAttentionInput,
  ResolveReturnInput,
  UpdateOrderStatusInput,
  UpdatePaymentInput,
} from './order.validators.js';
import { ORDER_VIEWS } from './order.validators.js';
import { buildReceiptPdf } from './receipt.pdf.js';
import { clearCart } from '../customers/customer.cart.js';
import * as couponService from '../coupons/coupon.service.js';
import * as newsletterService from '../newsletter/newsletter.service.js';
import * as giftCardService from '../gift-cards/giftCard.service.js';
import env from '../../config/env.js';
import AppError from '../../common/errors/AppError.js';
import {
  createRazorpayOrder,
  fetchOrderPayments,
  isValidPaymentSignature,
  razorpayEnabled,
  refundPayment,
  toPaise,
} from '../payments/razorpay.client.js';
import Order from './order.model.js';

// ── Pricing ─────────────────────────────────────────────────────────────────

const UNAVAILABLE_PROBLEM = 'This item is no longer available';

// Why a line can't be ordered as it is: the item is gone or hidden, there
// isn't enough stock, or its message is missing or too long.
export type LineProblemKind = 'unavailable' | 'stock' | 'personalization';

export interface PricedLine {
  itemType: ItemType;
  itemId: string;
  // The browser's id for a personalized line; null for ordinary lines.
  lineId: string | null;
  title: string;
  subtitle: string;
  coverImageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  shippingClass: ShippingClass;
  // What's left to order, or null when stock isn't tracked.
  available: number | null;
  // The customer's message, and what the product calls it.
  personalization: { label: string | null; message: string } | null;
  // Why this line can't be ordered as-is, if it can't.
  problem: string | null;
  problemKind: LineProblemKind | null;
}

export interface QuoteCoupon {
  code: string;
  description: string;
}

export interface OrderQuote {
  lines: PricedLine[];
  subtotal: number;
  // Coupon savings (0 without a valid code).
  discount: number;
  coupon: QuoteCoupon | null;
  // Why the code entered can't be used, if it can't.
  couponError: string | null;
  // null until a delivery state is known.
  deliveryCharge: number | null;
  freeDelivery: boolean;
  deliveryRegion: DeliveryRegionKey | null;
  // Abroad: the shipping zone. null within India (or before a destination).
  deliveryZone: ShippingZone | null;
  // Why the order can't be delivered to the country chosen, if it can't.
  deliveryError: string | null;
  // The speed this quote charges for (standard unless express was asked
  // for and is offered for the state).
  deliverySpeed: DeliverySpeed;
  deliveryEstimate: string | null;
  standardEstimate: string | null;
  // Express for this state: what it adds and how soon. null = not offered
  // (or no state yet).
  express: { surcharge: number; estimate: string } | null;
  // Subtotal still needed to reach free delivery (null = no threshold, or reached).
  freeDeliveryRemaining: number | null;
  // Whether cash on delivery can be picked for this cart, and its fee.
  cod: QuoteCod;
  paymentPlan: PaymentPlan;
  // The COD fee when COD is picked and allowed; part of the total.
  codFee: number;
  // Whether gift wrapping is offered, its fee, and what this quote charges.
  giftWrap: { available: boolean; fee: number };
  giftWrapFee: number;
  // A gift card paying part (or all) of the total.
  giftCard: { code: string; balance: number; applied: number } | null;
  giftCardError: string | null;
  giftCardAmount: number;
  total: number | null;
  canOrder: boolean;
}

export interface QuoteCod {
  available: boolean;
  fee: number;
  // Why it isn't offered, when it isn't (null when switched off entirely,
  // so the option is simply not shown).
  reason: string | null;
}

const rupeesText = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

// Cash on delivery: switched on in settings, the delivery state known, local
// states only if so set, and not above the order limit.
export const codFor = (
  settings: CodSettings,
  region: DeliveryRegionKey | null,
  totalBeforeFee: number | null
): QuoteCod => {
  if (!settings.enabled) return { available: false, fee: settings.fee, reason: null };
  if (region === null || totalBeforeFee === null) {
    return {
      available: false,
      fee: settings.fee,
      reason: 'Choose your state to see if cash on delivery is available',
    };
  }
  if (region === 'international') {
    return {
      available: false,
      fee: settings.fee,
      reason: 'Cash on delivery is only available within India',
    };
  }
  if (settings.localOnly && region !== 'local') {
    return {
      available: false,
      fee: settings.fee,
      reason: 'Cash on delivery is only available for local deliveries',
    };
  }
  if (settings.maxOrderTotal !== null && totalBeforeFee > settings.maxOrderTotal) {
    return {
      available: false,
      fee: settings.fee,
      reason: `Cash on delivery is available for orders up to ${rupeesText(settings.maxOrderTotal)}`,
    };
  }
  return { available: true, fee: settings.fee, reason: null };
};

// The same item added twice becomes one line with the quantities summed.
// Personalized lines never merge: each message is its own line, one copy.
const mergeLines = (lines: OrderLineInput[]): OrderLineInput[] => {
  const merged = new Map<string, OrderLineInput>();
  lines.forEach((line, index) => {
    if (line.personalization) {
      merged.set(`personalized:${index}`, { ...line, quantity: 1 });
      return;
    }
    const key = itemKey(line);
    const existing = merged.get(key);
    merged.set(key, existing ? { ...existing, quantity: existing.quantity + line.quantity } : line);
  });
  return [...merged.values()];
};

const personalizationProblem = (line: OrderLineInput, item: CatalogItem): string | null => {
  if (!item.personalization) return null;
  if (!line.personalization) return `Add your message for ${item.title} before ordering`;
  const length = messageLength(line.personalization);
  if (length > item.personalization.maxLength) {
    return `Your message for ${item.title} is ${length} characters — the limit is ${item.personalization.maxLength}`;
  }
  return null;
};

// Prices every line from the database — prices sent by the browser are never
// trusted — and checks each item can still be ordered in that quantity.
const priceLines = async (input: OrderLineInput[]): Promise<PricedLine[]> => {
  const catalog = await loadCatalogItems(input);
  // A message sent for an item that no longer takes one is dropped, so that
  // line folds back into an ordinary one.
  const lines = mergeLines(
    input.map((line) => {
      if (!line.personalization || catalog.get(itemKey(line))?.personalization) return line;
      const { personalization: _message, lineId: _lineId, ...plain } = line;
      return plain;
    })
  );

  // Several messages can be for the same product, so stock is checked
  // against everything ordered of it, not line by line.
  const totals = new Map<string, number>();
  for (const line of lines) {
    totals.set(itemKey(line), (totals.get(itemKey(line)) ?? 0) + line.quantity);
  }

  return lines.map((line) => {
    const item = catalog.get(itemKey(line));
    const lineId = line.personalization ? (line.lineId ?? null) : null;

    if (!item || !item.isAvailable) {
      return {
        itemType: line.itemType,
        itemId: line.itemId,
        lineId,
        title: item?.title ?? 'Unavailable item',
        subtitle: item?.subtitle ?? '',
        coverImageUrl: item?.coverImageUrl ?? null,
        unitPrice: item?.price ?? 0,
        quantity: line.quantity,
        lineTotal: 0,
        shippingClass: item?.shippingClass ?? 'standard',
        available: 0,
        personalization: null,
        problem: UNAVAILABLE_PROBLEM,
        problemKind: 'unavailable',
      };
    }

    const total = totals.get(itemKey(line)) ?? line.quantity;
    let problem: string | null = null;
    let problemKind: LineProblemKind | null = null;
    if (item.stock !== null && item.stock <= 0) {
      problem = `${item.title} is out of stock`;
      problemKind = 'stock';
    } else if (item.stock !== null && total > item.stock) {
      problem = `Only ${item.stock} left of ${item.title}`;
      problemKind = 'stock';
    } else {
      problem = personalizationProblem(line, item);
      if (problem) problemKind = 'personalization';
    }

    return {
      itemType: line.itemType,
      itemId: line.itemId,
      lineId,
      title: item.title,
      subtitle: item.subtitle,
      coverImageUrl: item.coverImageUrl,
      unitPrice: item.price,
      quantity: line.quantity,
      lineTotal: item.price * line.quantity,
      shippingClass: item.shippingClass,
      available: item.stock,
      personalization:
        line.personalization && item.personalization
          ? { label: item.personalization.label, message: line.personalization }
          : null,
      problem,
      problemKind,
    };
  });
};

interface BuiltQuote extends OrderQuote {
  // The coupon itself, for redeeming when the order is placed.
  couponDoc: { _id: Types.ObjectId; oncePerCustomer: boolean } | null;
  // The gift card, for spending when the order is placed.
  giftCardDoc: { _id: Types.ObjectId; code: string } | null;
}

interface QuoteOptions {
  country?: string;
  state?: string;
  couponCode?: string;
  paymentPlan?: PaymentPlan;
  deliverySpeed?: DeliverySpeed;
  giftWrap?: boolean;
  giftCardCode?: string;
}

const buildQuote = async (
  items: OrderLineInput[],
  {
    country = HOME_COUNTRY,
    state,
    couponCode,
    paymentPlan = 'prepaid',
    deliverySpeed = 'standard',
    giftWrap: wantsGiftWrap = false,
    giftCardCode,
  }: QuoteOptions = {}
): Promise<BuiltQuote> => {
  const [lines, settings] = await Promise.all([priceLines(items), getSettings()]);
  const orderable = lines.filter((line) => !line.problem);
  const subtotal = orderable.reduce((sum, line) => sum + line.lineTotal, 0);

  const couponCheck = couponCode ? await couponService.checkCoupon(couponCode, subtotal) : null;
  const discount = couponCheck?.ok ? couponCheck.discount : 0;
  // Free delivery and the "add ₹X more" hint go by what is actually paid
  // for the items, after the discount.
  const payable = subtotal - discount;

  const abroad = country !== HOME_COUNTRY;
  const threshold = freeDeliveryThresholdFor(country, settings.delivery, settings.international);
  const freeDeliveryRemaining =
    threshold !== null && payable < threshold ? threshold - payable : null;

  // India needs the state to price delivery; abroad the country is enough.
  let delivery: DeliveryQuote | null = null;
  let deliveryError: string | null = null;
  if (abroad) {
    const result = calculateInternationalDelivery(
      orderable,
      payable,
      country,
      settings.international
    );
    if ('error' in result) deliveryError = result.error;
    else delivery = result;
  } else if (state) {
    delivery = calculateDelivery(orderable, payable, state, settings.delivery, deliverySpeed);
  }
  const giftWrapFee = wantsGiftWrap && settings.giftWrap.enabled ? settings.giftWrap.fee : 0;
  const totalBeforeFee = delivery ? payable + delivery.charge + giftWrapFee : null;
  const cod = codFor(settings.cod, delivery?.region ?? null, totalBeforeFee);
  const codFee = paymentPlan === 'cod' && cod.available ? cod.fee : 0;
  // A gift card pays from the total due (or, before delivery is known, from
  // the items and wrapping).
  const due = totalBeforeFee === null ? payable + giftWrapFee : totalBeforeFee + codFee;
  const giftCardCheck = giftCardCode
    ? await giftCardService.checkGiftCard(giftCardCode, due)
    : null;
  const giftCardAmount = giftCardCheck?.ok ? giftCardCheck.amount : 0;

  return {
    lines,
    subtotal,
    discount,
    coupon: couponCheck?.ok
      ? { code: couponCheck.coupon.code, description: couponCheck.coupon.description }
      : null,
    couponError: couponCheck && !couponCheck.ok ? couponCheck.error : null,
    couponDoc: couponCheck?.ok ? couponCheck.coupon : null,
    deliveryCharge: delivery?.charge ?? null,
    freeDelivery: delivery?.isFree ?? false,
    deliveryRegion: delivery?.region ?? null,
    deliveryZone: delivery?.zone ?? null,
    deliveryError,
    deliverySpeed: delivery?.speed ?? 'standard',
    deliveryEstimate: delivery?.estimate ?? null,
    standardEstimate: delivery?.standardEstimate ?? null,
    express: delivery?.express ?? null,
    freeDeliveryRemaining,
    cod,
    paymentPlan,
    codFee,
    giftWrap: { available: settings.giftWrap.enabled, fee: settings.giftWrap.fee },
    giftWrapFee,
    giftCard: giftCardCheck?.ok
      ? {
          code: giftCardCheck.card.code,
          balance: giftCardCheck.card.balance,
          applied: giftCardAmount,
        }
      : null,
    giftCardError: giftCardCheck && !giftCardCheck.ok ? giftCardCheck.error : null,
    giftCardAmount,
    giftCardDoc: giftCardCheck?.ok ? giftCardCheck.card : null,
    total: totalBeforeFee === null ? null : totalBeforeFee + codFee - giftCardAmount,
    canOrder: lines.length > 0 && lines.every((line) => !line.problem),
  };
};

export const quoteOrder = async (input: QuoteOrderInput): Promise<OrderQuote> => {
  const {
    couponDoc: _couponDoc,
    giftCardDoc: _giftCardDoc,
    ...quote
  } = await buildQuote(input.items, {
    state: input.state,
    couponCode: input.couponCode,
    paymentPlan: input.paymentPlan,
    deliverySpeed: input.deliverySpeed,
    country: input.country,
    giftWrap: input.giftWrap,
    giftCardCode: input.giftCardCode,
  });
  return quote;
};

// A code marked once-per-customer: has this account, or this phone number,
// already used it on an order that wasn't cancelled or left to expire?
const hasCustomerUsed = async (
  code: string,
  customerId: string | null,
  phone: string
): Promise<boolean> => {
  const who: Record<string, unknown>[] = [{ customerPhone: phone }];
  if (customerId) who.push({ customer: new Types.ObjectId(customerId) });
  const found = await Order.exists({
    couponCode: code,
    status: { $nin: ['cancelled', 'expired'] },
    $or: who,
  }).exec();
  return found !== null;
};

const couponProblem = (msg: string) =>
  new ValidationError('Validation failed', [{ path: 'couponCode', msg }]);

// ── Placing an order ────────────────────────────────────────────────────────

const generateOrderNumber = async (): Promise<string> =>
  `LL-${1000 + (await nextSequence('order'))}`;

const generateReceiptNumber = async (): Promise<string> => {
  const year = financialYearLabel();
  const seq = await nextSequence(`receipt-${year}`);
  return `LL/${year}/${String(seq).padStart(4, '0')}`;
};

const notify = (task: Promise<void>, context: string): void => runInBackground(task, context);

// Which channel a checkout order goes on: "online" (pay on the site, stock
// held while paying) when there is something to pay before shipping;
// otherwise "whatsapp", the channel for orders not paid through the gateway
// (cash on delivery, already covered by a gift card, and old WhatsApp orders).
const checkoutChannelFor = (paymentPlan: PaymentPlan, totalDue: number | null): OrderChannel =>
  paymentPlan !== 'cod' && (totalDue ?? 0) > 0 ? 'online' : 'whatsapp';

// Paying first is done on the site only. Without Razorpay keys there is no
// way to take the money, so such orders are refused. The test suite still
// places pay-later orders to cover the admin's manual "record payment" (used
// for cash on delivery and old WhatsApp orders); nothing else can.
let manualPrepaidAllowed = env.nodeEnv === 'test';
export const allowManualPrepaidOrders = (allowed: boolean): void => {
  manualPrepaidAllowed = allowed;
};

// What the browser needs to open Razorpay's checkout for an order.
export interface PaymentSession {
  provider: 'razorpay';
  keyId: string;
  razorpayOrderId: string;
  // Paise.
  amount: number;
  currency: 'INR';
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  expiresAt: Date | null;
}

const paymentSessionFor = async (order: OrderLean): Promise<PaymentSession> => {
  const { store } = await getSettings();
  return {
    provider: 'razorpay',
    keyId: env.razorpay!.keyId,
    razorpayOrderId: order.gateway!.orderId!,
    amount: order.gateway!.amount,
    currency: 'INR',
    name: store.name,
    description: `Order ${order.orderNumber}`,
    prefill: {
      name: order.customerName,
      email: order.customerEmail ?? '',
      contact: order.customerPhone,
    },
    expiresAt: order.expiresAt ?? null,
  };
};

// How long an online order holds its stock while the customer pays.
export const PAYMENT_WINDOW_MINUTES = 30;

const hashAccessToken = (token: string): string => createHash('sha256').update(token).digest('hex');

// What the customer gets back right after placing an order. The access token
// is shown only here: it is the private link to the order for guests, and only
// its hash is stored.
export type PlacedOrderDto = PublicOrderDto & {
  accessToken: string;
  expiresAt: Date | null;
  // Set when the customer pays on the site next (Razorpay).
  payment: PaymentSession | null;
};

export const createOrder = async (
  payload: CreateOrderInput,
  customerId: string | null = null,
  requestedChannel?: OrderChannel
): Promise<PlacedOrderDto> => {
  const quote = await buildQuote(payload.items, {
    country: payload.country,
    state: payload.state,
    couponCode: payload.couponCode,
    paymentPlan: payload.paymentPlan,
    deliverySpeed: payload.deliverySpeed,
    giftWrap: payload.giftWrap,
    giftCardCode: payload.giftCardCode,
  });
  const cod = payload.paymentPlan === 'cod';
  if (cod && quote.total === 0) {
    throw new ValidationError('Validation failed', [
      {
        path: 'paymentPlan',
        msg: 'Your gift card covers the whole order, so there is nothing to pay on delivery',
      },
    ]);
  }
  let channel = requestedChannel ?? checkoutChannelFor(payload.paymentPlan, quote.total);
  if (channel === 'online' && !requestedChannel && !razorpayEnabled()) {
    if (!manualPrepaidAllowed) {
      throw new AppError('Online payment is not available right now. Please try again later.', 503);
    }
    channel = 'whatsapp';
  }
  if (quote.deliveryError) {
    throw new ValidationError('Validation failed', [{ path: 'country', msg: quote.deliveryError }]);
  }
  if (payload.deliverySpeed === 'express' && quote.deliverySpeed !== 'express') {
    throw new ValidationError('Validation failed', [
      {
        path: 'deliverySpeed',
        msg: 'Express delivery is not available for this address. Please choose standard delivery.',
      },
    ]);
  }
  if (cod && !quote.cod.available) {
    throw new ValidationError('Validation failed', [
      {
        path: 'paymentPlan',
        msg: quote.cod.reason ?? 'Cash on delivery is not available',
      },
    ]);
  }

  const problems: ErrorDetail[] = quote.lines.flatMap((line, index) =>
    line.problem ? [{ path: `items.${index}`, msg: line.problem }] : []
  );
  if (problems.length > 0) {
    // Out-of-stock is a clash with current stock (409); a missing item is a
    // bad request (400).
    const outOfStock = quote.lines.some((line) => line.problemKind === 'stock');
    if (outOfStock)
      throw new ConflictError('Some items are not available in that quantity', problems);
    throw new ValidationError('Validation failed', problems);
  }

  // A code that stopped working since the cart was priced is reported, not
  // silently dropped, so the customer never pays more than they were shown.
  if (quote.couponError) throw couponProblem(quote.couponError);
  if (quote.giftCardError) {
    throw new ValidationError('Validation failed', [
      { path: 'giftCardCode', msg: quote.giftCardError },
    ]);
  }
  const coupon = quote.coupon;
  if (coupon && quote.couponDoc) {
    if (
      quote.couponDoc.oncePerCustomer &&
      (await hasCustomerUsed(coupon.code, customerId, payload.customerPhone))
    ) {
      throw couponProblem("You've already used this code");
    }
    if (!(await couponService.redeemCoupon(quote.couponDoc._id))) {
      throw couponProblem('That code has been fully used');
    }
  }

  const items: OrderItem[] = quote.lines.map((line) => ({
    itemType: line.itemType,
    item: line.itemId as unknown as OrderItem['item'],
    title: line.title,
    subtitle: line.subtitle,
    unitPrice: line.unitPrice,
    quantity: line.quantity,
    lineTotal: line.lineTotal,
    coverImageUrl: line.coverImageUrl,
    shippingClass: line.shippingClass,
    stockDeducted: false,
    personalization: line.personalization,
  }));

  // If the order doesn't go through after the code was redeemed, give the
  // use back.
  const ref = { _id: new Types.ObjectId(), orderNumber: await generateOrderNumber() };

  // The gift card's share comes off its balance now, in one guarded update.
  const giftCard = quote.giftCardDoc;
  if (giftCard && quote.giftCardAmount > 0) {
    if (!(await giftCardService.spendGiftCard(giftCard._id, quote.giftCardAmount, ref))) {
      if (coupon) await couponService.releaseCoupon(coupon.code).catch(() => undefined);
      throw new ConflictError(
        'The gift card balance changed. Please check your total and try again.',
        [{ path: 'giftCardCode', msg: 'The gift card balance changed' }]
      );
    }
  }

  // If the order doesn't go through after this point, give back the coupon
  // use and the gift card money it took.
  const releaseCoupon = async () => {
    if (coupon) await couponService.releaseCoupon(coupon.code).catch(() => undefined);
    if (giftCard && quote.giftCardAmount > 0) {
      await giftCardService
        .refundGiftCard(giftCard.code, quote.giftCardAmount, ref)
        .catch(() => undefined);
    }
  };
  const online = channel === 'online';
  // Online orders hold their stock while the customer pays; COD orders take
  // it now because they ship before any money arrives.
  const takesStockNow = online || cod;

  // Online orders take their stock now, so nobody can pay for a copy that
  // someone else is already paying for. All or nothing: a shortage (someone
  // bought the last copy since the quote) leaves the shelves untouched.
  if (takesStockNow) {
    const held = await inventoryService.deductForOrder(
      ref,
      items.map((item) => ({
        itemType: item.itemType,
        item: item.item,
        title: item.title,
        quantity: item.quantity,
      })),
      null,
      'order_placed'
    );
    if (!held.ok) {
      await releaseCoupon();
      throw new ConflictError(
        'Some items are not available in that quantity',
        held.shortages.map((shortage) => ({
          path: `items.${items.findIndex((item) => item.title === shortage.title)}`,
          msg:
            shortage.available > 0
              ? `Only ${shortage.available} left of ${shortage.title}`
              : `${shortage.title} is out of stock`,
        }))
      );
    }
    held.deducted.forEach((deducted, index) => {
      items[index]!.stockDeducted = deducted;
    });
  }

  const accessToken = randomBytes(24).toString('base64url');
  const expiresAt = online ? new Date(Date.now() + PAYMENT_WINDOW_MINUTES * 60 * 1000) : null;

  let order: OrderLean;
  try {
    order = await orderRepository.createOrder(
      {
        _id: ref._id,
        orderNumber: ref.orderNumber,
        channel,
        items,
        subtotal: quote.subtotal,
        discount: quote.discount,
        couponCode: coupon?.code ?? null,
        deliveryCharge: quote.deliveryCharge ?? 0,
        paymentPlan: payload.paymentPlan,
        codFee: quote.codFee,
        giftWrap: quote.giftWrapFee > 0,
        giftWrapFee: quote.giftWrapFee,
        giftCardCode: giftCard && quote.giftCardAmount > 0 ? giftCard.code : null,
        giftCardAmount: quote.giftCardAmount,
        giftNote: payload.giftNote ?? null,
        returnRequest: null,
        total: quote.total ?? quote.subtotal - quote.discount,
        deliveryRegion: quote.deliveryRegion ?? 'domestic',
        deliverySpeed: quote.deliverySpeed,
        deliveryZone: quote.deliveryZone,
        deliveryEstimate: quote.deliveryEstimate ?? '',
        customer: customerId ? new Types.ObjectId(customerId) : null,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        customerAltPhone: payload.customerAltPhone,
        customerEmail: payload.customerEmail,
        addressLine: payload.addressLine,
        locality: payload.locality,
        city: payload.city,
        state: payload.state,
        pincode: payload.pincode,
        country: payload.country,
        note: payload.note,
        gateway: null,
        expiresAt,
        accessTokenHash: hashAccessToken(accessToken),
      },
      online ? 'awaiting_payment' : 'placed'
    );
  } catch (error) {
    // The order was never saved: put back the stock and coupon use it was holding.
    if (takesStockNow) {
      await inventoryService.restoreForOrder(ref, items, 'order_cancelled', null);
    }
    await releaseCoupon();
    throw error;
  }

  // An online order isn't real until it's paid: the shop is told, and the
  // saved cart emptied, when the payment comes in (see markOrderPaid).
  // Paying on the site: open a Razorpay order for the total. If that fails,
  // the order is undone (stock, coupon and gift card given back).
  let payment: PaymentSession | null = null;
  if (online && razorpayEnabled()) {
    try {
      const gatewayOrder = await createRazorpayOrder(toPaise(order.total), order.orderNumber, {
        orderNumber: order.orderNumber,
      });
      order =
        (await orderRepository.updateById(order._id.toString(), {
          $set: {
            gateway: {
              provider: 'razorpay',
              orderId: gatewayOrder.id,
              paymentId: null,
              amount: gatewayOrder.amount,
              attempts: [],
            },
          },
        })) ?? order;
      payment = await paymentSessionFor(order);
    } catch (error) {
      const undone = await orderRepository.updateIf(
        order._id.toString(),
        { status: 'awaiting_payment' },
        {
          $set: { status: 'cancelled', ...cancellationFields(order) },
          $push: { statusHistory: event('cancelled', null, 'Online payment could not be started') },
        }
      );
      if (undone) await afterCancellation(order, null);
      logger.error(
        { err: error, orderNumber: order.orderNumber },
        'Could not start Razorpay payment'
      );
      throw new AppError(
        'Online payment is unavailable right now. Please try again in a moment.',
        502
      );
    }
  }

  // Paid in full by gift card: nothing to collect, so it's paid already.
  if (order.total === 0 && order.giftCardAmount > 0) {
    order =
      (await markOrderPaid(
        order,
        {
          method: 'gift_card',
          noteText: `Paid in full by gift card ${order.giftCardCode ?? ''}`.trim(),
          quiet: true,
        },
        null
      )) ?? order;
  }

  if (!online) await announceNewOrder(order, accessToken);

  // Ticked "email me about new arrivals" at checkout.
  if (payload.newsletter && payload.customerEmail) {
    notify(
      newsletterService
        .subscribe({
          email: payload.customerEmail,
          name: payload.customerName,
          source: 'checkout',
          customerId,
        })
        .then(() => undefined),
      'Failed to add newsletter subscriber at checkout'
    );
  }

  return { ...toPublicOrderDto(order), accessToken, expiresAt, payment };
};

// ── Paying online (Razorpay) ────────────────────────────────────────────────

export interface Payer {
  customerId: string | null;
  token: string | null;
}

// The order, if this visitor may pay for it: its account, or its private link.
const loadOrderForPayer = async (id: string, payer: Payer): Promise<OrderLean> => {
  if (payer.token) return loadGuestOrder(id, payer.token);
  if (payer.customerId) return loadCustomerOrder(payer.customerId, id);
  throw new NotFoundError('Order not found');
};

/** Opening the payment again (closed the window, or came back later). */
export const getPaymentSession = async (id: string, payer: Payer): Promise<PaymentSession> => {
  const order = await loadOrderForPayer(id, payer);
  if (order.status !== 'awaiting_payment' || !order.gateway?.orderId || !razorpayEnabled()) {
    throw new ValidationError('Validation failed', [
      { path: 'status', msg: 'This order is not waiting for payment' },
    ]);
  }
  return paymentSessionFor(order);
};

export interface PaymentProof {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

/**
 * The checkout's "paid" callback. Checks Razorpay's signature (so a browser
 * can't fake it), then records the payment. The webhook may have recorded it
 * already; that's fine.
 */
export const confirmOnlinePayment = async (
  id: string,
  payer: Payer,
  proof: PaymentProof
): Promise<CustomerOrderDto> => {
  const order = await loadOrderForPayer(id, payer);
  const gatewayOrderId = order.gateway?.orderId;
  if (
    !razorpayEnabled() ||
    !gatewayOrderId ||
    proof.razorpay_order_id !== gatewayOrderId ||
    !isValidPaymentSignature(gatewayOrderId, proof.razorpay_payment_id, proof.razorpay_signature)
  ) {
    throw new ValidationError('Validation failed', [
      {
        path: 'payment',
        msg: 'We could not verify this payment. If money left your account, message us.',
      },
    ]);
  }
  await recordGatewayPayment(order, proof.razorpay_payment_id, payer.token ?? undefined);
  return customerDto(normalizeOrder((await orderRepository.findById(id))!));
};

// Marks an online order paid by a Razorpay payment (once, whoever gets here
// first: the checkout callback, the webhook, or the expiry job).
const recordGatewayPayment = async (
  order: OrderLean,
  paymentId: string,
  guestToken?: string
): Promise<void> => {
  if (order.paymentStatus === 'paid') return;
  const paid = await markOrderPaid(
    order,
    { method: 'online', noteText: `Paid online (Razorpay ${paymentId})` },
    null,
    { guestToken }
  );
  if (paid) {
    await orderRepository.updateById(order._id.toString(), {
      $set: { 'gateway.paymentId': paymentId },
    });
  }
};

interface RazorpayWebhookEvent {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id: string;
        order_id: string;
        status: string;
        method?: string;
        error_code?: string | null;
        error_description?: string | null;
      };
    };
    refund?: { entity?: { id: string; payment_id: string; amount: number } };
  };
}

/** Razorpay's server-to-server updates (signature already checked). */
export const handleRazorpayWebhook = async (body: RazorpayWebhookEvent): Promise<void> => {
  const payment = body.payload?.payment?.entity;
  if (payment && (body.event === 'payment.captured' || body.event === 'order.paid')) {
    const stored = await Order.findOne({ 'gateway.orderId': payment.order_id })
      .lean<OrderLean>()
      .exec();
    if (stored) await recordGatewayPayment(normalizeOrder(stored), payment.id);
    return;
  }
  if (payment && body.event === 'payment.failed') {
    await Order.updateOne(
      { 'gateway.orderId': payment.order_id },
      {
        $push: {
          'gateway.attempts': {
            paymentId: payment.id,
            status: 'failed',
            method: payment.method ?? null,
            errorCode: payment.error_code ?? null,
            errorDescription: payment.error_description ?? null,
            at: new Date(),
          },
        },
      }
    ).exec();
    return;
  }
  const refund = body.payload?.refund?.entity;
  if (refund && body.event === 'refund.processed') {
    await Order.updateOne(
      { 'gateway.paymentId': refund.payment_id },
      {
        $push: {
          internalNotes: {
            text: `Razorpay refund ${refund.id} processed (₹${refund.amount / 100})`,
            byEmail: null,
            at: new Date(),
          },
        },
      }
    ).exec();
  }
};

// Tells the shop about a new order and empties the customer's saved cart —
// otherwise it would reappear when they sign in somewhere else. Neither may
// fail an order that has already been placed.
const announceNewOrder = async (order: OrderLean, guestToken?: string): Promise<void> => {
  const dto = toAdminOrderDto(order);
  notify(sendNewOrderAlert(dto), 'Failed to send new-order alert');
  if (dto.customerEmail) {
    notify(sendOrderConfirmationEmail(dto, guestToken), 'Failed to send order confirmation');
  }
  if (order.customer) {
    await clearCart(order.customer.toString()).catch((error: unknown) =>
      logger.error({ err: error }, 'Failed to clear saved cart after order')
    );
  }
};

// ── Guest access by private link ────────────────────────────────────────────

// A guest's view of their own order, via the token from the private link.
// A wrong token looks exactly like a missing order.
const loadGuestOrder = async (id: string, token: string): Promise<OrderLean> => {
  const stored = await orderRepository.findById(id);
  const expected = stored?.accessTokenHash;
  if (!stored || !expected) throw new NotFoundError('Order not found');

  const given = Buffer.from(hashAccessToken(token), 'hex');
  const actual = Buffer.from(expected, 'hex');
  if (given.length !== actual.length || !timingSafeEqual(given, actual)) {
    throw new NotFoundError('Order not found');
  }
  return normalizeOrder(stored);
};

export const getOrderWithToken = async (id: string, token: string): Promise<CustomerOrderDto> =>
  customerDto(await loadGuestOrder(id, token));

// The same self-service a signed-in customer has, through the private link.
export const cancelGuestOrder = async (
  id: string,
  token: string,
  input: CancelMyOrderInput
): Promise<CustomerOrderDto> => cancelLoadedOrder(await loadGuestOrder(id, token), input);

export const requestGuestReturn = async (
  id: string,
  token: string,
  input: RequestReturnInput
): Promise<CustomerOrderDto> => requestReturnForOrder(await loadGuestOrder(id, token), input);

export const getGuestReceiptPdf = async (
  id: string,
  token: string
): Promise<{ order: AdminOrderDto; pdf: Buffer }> => {
  const order = await loadGuestOrder(id, token);
  if (order.paymentStatus === 'unpaid') throw new NotFoundError('No receipt yet');
  return getReceiptPdf(id);
};

// ── Admin: reading ──────────────────────────────────────────────────────────

export interface AdminOrderPage {
  orders: AdminOrderDto[];
  total: number;
  page: number;
  pageSize: number;
}

export const listAdminOrders = async (filters: ListAdminOrdersQuery): Promise<AdminOrderPage> => {
  const { orders, total } = await orderRepository.findAdminOrders(filters);
  return {
    orders: orders.map(toAdminOrderDto),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
  };
};

export const getOrderViewCounts = async (): Promise<Record<OrderView, number>> => {
  const counts = await Promise.all(ORDER_VIEWS.map((view) => orderRepository.countByView(view)));
  return Object.fromEntries(ORDER_VIEWS.map((view, index) => [view, counts[index]])) as Record<
    OrderView,
    number
  >;
};

const loadOrder = async (id: string): Promise<OrderLean> => {
  const stored = await orderRepository.findById(id);
  if (!stored) throw new NotFoundError('Order not found');
  return normalizeOrder(stored);
};

export const getAdminOrder = async (id: string): Promise<AdminOrderDto> =>
  toAdminOrderDto(await loadOrder(id));

// ── Admin: status changes ───────────────────────────────────────────────────

// Which status each status may move to. Kept deliberately small: mistakes are
// fixed by moving forward (e.g. returned → shipped again), not by undoing.
const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  // Moves to "placed" only by being paid (see markOrderPaid).
  awaiting_payment: ['cancelled'],
  expired: [],
  placed: ['packed', 'shipped', 'cancelled'],
  packed: ['placed', 'shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: ['returned'],
  returned: ['shipped', 'cancelled'],
  cancelled: [],
};

const event = (status: OrderStatus, actor: Actor | null, note: string | null = null) => ({
  status,
  at: new Date(),
  byEmail: actor?.email ?? null,
  note,
});

const stockRef = (order: OrderLean) => ({ _id: order._id, orderNumber: order.orderNumber });

const stockLines = (order: OrderLean) =>
  order.items.map((item) => ({
    itemType: item.itemType,
    item: item.item,
    title: item.title,
    quantity: item.quantity,
    stockDeducted: item.stockDeducted,
  }));

const saved = (order: OrderLean | null): AdminOrderDto => {
  // The guarded update found nothing: someone else changed the order first.
  if (!order)
    throw new ConflictError('This order was just changed by someone else. Reload and try again.');
  return toAdminOrderDto(order);
};

export const updateOrderStatus = async (
  id: string,
  input: UpdateOrderStatusInput,
  actor: Actor
): Promise<AdminOrderDto> => {
  const order = await loadOrder(id);
  const next = input.status;

  if (order.status === next) return toAdminOrderDto(order);

  if (!ALLOWED_TRANSITIONS[order.status].includes(next)) {
    throw new ValidationError('Validation failed', [
      { path: 'status', msg: `An order that is ${order.status} cannot be marked ${next}` },
    ]);
  }

  // Cash-on-delivery orders ship unpaid; the courier collects the money.
  if (next === 'shipped' && order.paymentStatus !== 'paid' && order.paymentPlan !== 'cod') {
    throw new ValidationError('Validation failed', [
      { path: 'status', msg: 'Record the payment before marking the order shipped' },
    ]);
  }

  const set: Record<string, unknown> = { status: next };
  const now = new Date();

  if (next === 'shipped') {
    set['shipment.courier'] = input.courier;
    set['shipment.trackingNumber'] = input.trackingNumber;
    set['shipment.trackingUrl'] = input.trackingUrl;
    set['shipment.shippedAt'] = now;
    set['shipment.deliveredAt'] = null;
  }
  if (next === 'delivered') set['shipment.deliveredAt'] = now;

  if (next === 'cancelled') Object.assign(set, cancellationFields(order));

  const updated = await orderRepository.updateIf(
    id,
    { status: order.status },
    { $set: set, $push: { statusHistory: event(next, actor, input.note) } }
  );
  const dto = saved(updated);

  if (next === 'cancelled') await afterCancellation(order, actor);

  if (dto.customerEmail) {
    if (next === 'shipped')
      notify(sendOrderShippedEmail(dto), 'Failed to send order-shipped email');
    if (next === 'delivered') {
      notify(
        getReturnSettings().then((returns) => sendOrderDeliveredEmail(dto, returns)),
        'Failed to send order-delivered email'
      );
    }
    if (next === 'cancelled') {
      notify(sendOrderCancelledEmail(dto, 'shop'), 'Failed to send order-cancelled email');
    }
  }
  return dto;
};

// ── Cancelling (shop or customer) ───────────────────────────────────────────

// What a cancelled order's document changes to. The stock and coupon it was
// holding are given back by afterCancellation, once the change is saved, so
// a lost race (someone else moved the order first) gives back nothing twice.
const cancellationFields = (order: OrderLean): Record<string, unknown> => ({
  ...Object.fromEntries(order.items.map((_, index) => [`items.${index}.stockDeducted`, false])),
  stockPending: false,
  expiresAt: null,
  ...(order.paymentStatus === 'paid'
    ? {
        needsAttention: true,
        attentionReason: 'Cancelled after payment — refund the customer, then mark it refunded',
      }
    : { needsAttention: false, attentionReason: null }),
});

const afterCancellation = async (order: OrderLean, actor: Actor | null): Promise<void> => {
  await inventoryService.restoreForOrder(
    stockRef(order),
    stockLines(order),
    'order_cancelled',
    actor
  );
  // Give the coupon use back, so the customer (or someone else, if the code
  // has a limit) can use it again.
  if (order.couponCode) await couponService.releaseCoupon(order.couponCode);
  await refundOrderGiftCard(order);
};

// Puts an order's gift card money back on the card.
const refundOrderGiftCard = async (order: OrderLean): Promise<void> => {
  if (order.giftCardCode && (order.giftCardAmount ?? 0) > 0) {
    await giftCardService.refundGiftCard(order.giftCardCode, order.giftCardAmount, stockRef(order));
  }
};

// The customer cancels their own order, while the shop hasn't started on it.
// A paid order is flagged for the shop to refund.
export const cancelMyOrder = async (
  customerId: string,
  id: string,
  input: CancelMyOrderInput
): Promise<CustomerOrderDto> => cancelLoadedOrder(await loadCustomerOrder(customerId, id), input);

const cancelLoadedOrder = async (
  order: OrderLean,
  input: CancelMyOrderInput
): Promise<CustomerOrderDto> => {
  const id = order._id.toString();
  if (!customerCanCancel(order)) {
    throw new ValidationError('Validation failed', [
      {
        path: 'status',
        msg: 'This order is already being prepared, so it can no longer be cancelled here. Message us and we will help.',
      },
    ]);
  }

  const note = input.reason
    ? `Cancelled by the customer: ${input.reason}`
    : 'Cancelled by the customer';
  const updated = await orderRepository.updateIf(
    id,
    { status: order.status, customer: order.customer },
    {
      $set: { status: 'cancelled', ...cancellationFields(order) },
      $push: { statusHistory: event('cancelled', null, note) },
    }
  );
  const dto = saved(updated);
  await afterCancellation(order, null);

  notify(
    sendShopNotice(dto, `Order ${dto.orderNumber} was cancelled by the customer`, note),
    'Failed to send cancellation notice'
  );
  if (dto.customerEmail) {
    notify(sendOrderCancelledEmail(dto, 'customer'), 'Failed to send order-cancelled email');
  }
  return customerDto(updated!);
};

// ── Returns ─────────────────────────────────────────────────────────────────

const RETURN_ATTENTION = 'Return requested — approve or decline it';

// The customer's view of an order, with "can I return it?" decided by the
// shop's current returns settings.
async function customerDto(order: OrderLean): Promise<CustomerOrderDto> {
  return toCustomerOrderDto(order, await getReturnSettings());
}

export const requestReturn = async (
  customerId: string,
  id: string,
  input: RequestReturnInput
): Promise<CustomerOrderDto> =>
  requestReturnForOrder(await loadCustomerOrder(customerId, id), input);

const requestReturnForOrder = async (
  order: OrderLean,
  input: RequestReturnInput
): Promise<CustomerOrderDto> => {
  const id = order._id.toString();
  const policy = await getReturnSettings();
  if (!policy.enabled) {
    throw new ValidationError('Validation failed', [
      {
        path: 'returnRequest',
        msg: 'Returns are not taken through the website right now. Please message us if something is wrong with your order.',
      },
    ]);
  }
  if (!customerCanRequestReturn(order, policy)) {
    throw new ValidationError('Validation failed', [
      {
        path: 'returnRequest',
        msg: order.returnRequest
          ? 'A return has already been requested for this order'
          : `Returns can be requested within ${policy.windowDays} days of delivery`,
      },
    ]);
  }
  if (input.reason === 'changed_mind' && !policy.changeOfMind) {
    throw new ValidationError('Validation failed', [
      {
        path: 'reason',
        msg: 'We only accept returns of damaged, wrong or not-as-described items',
      },
    ]);
  }

  const updated = await orderRepository.updateIf(
    id,
    { status: 'delivered', returnRequest: null, customer: order.customer },
    {
      $set: {
        returnRequest: {
          reason: input.reason,
          details: input.details,
          requestedAt: new Date(),
          status: 'requested',
          resolvedAt: null,
          resolutionNote: null,
          resolvedByEmail: null,
        },
        needsAttention: true,
        attentionReason: RETURN_ATTENTION,
      },
    }
  );
  const dto = saved(updated);
  notify(
    sendShopNotice(
      dto,
      `Return requested for order ${dto.orderNumber}`,
      `Reason: ${input.reason.replace(/_/g, ' ')}${input.details ? `\n${input.details}` : ''}`
    ),
    'Failed to send return-request notice'
  );
  return customerDto(updated!);
};

// The shop approves or declines a return request. An approved return is then
// handled as usual: collect the parcel, mark the order "returned", and mark
// the payment refunded.
export const resolveReturn = async (
  id: string,
  input: ResolveReturnInput,
  actor: Actor
): Promise<AdminOrderDto> => {
  const order = await loadOrder(id);
  if (order.returnRequest?.status !== 'requested') {
    throw new ValidationError('Validation failed', [
      { path: 'returnRequest', msg: 'This order has no open return request' },
    ]);
  }

  const now = new Date();
  const clearsAttention = order.attentionReason === RETURN_ATTENTION;
  const updated = await orderRepository.updateIf(
    id,
    { 'returnRequest.status': 'requested' },
    {
      $set: {
        'returnRequest.status': input.decision,
        'returnRequest.resolvedAt': now,
        'returnRequest.resolutionNote': input.note,
        'returnRequest.resolvedByEmail': actor.email,
        ...(clearsAttention ? { needsAttention: false, attentionReason: null } : {}),
      },
      $push: {
        internalNotes: {
          text: `Return ${input.decision}${input.note ? `: ${input.note}` : ''}`,
          byEmail: actor.email,
          at: now,
        },
      },
    }
  );
  const dto = saved(updated);
  if (dto.customerEmail) {
    notify(sendReturnDecisionEmail(dto), 'Failed to send return-decision email');
  }
  return dto;
};

// ── Admin: payment ──────────────────────────────────────────────────────────

const shortageReason = (shortages: inventoryService.StockShortage[]): string =>
  `Not enough stock: ${shortages
    .map((s) => `${s.title} (needed ${s.requested}, had ${s.available})`)
    .join(', ')}. Restock or source the copies, then resolve.`;

export interface PaymentRecord {
  method: PaymentMethod;
  // The line written to the order's internal notes.
  noteText: string;
  // Skip the "payment received" email (the confirmation already says paid).
  quiet?: boolean;
}

// Records a payment on an unpaid order and takes whatever stock it doesn't
// already hold. Shared by the admin ("mark paid") and, later, the payment
// gateway. Returns null if the order was changed by someone else first (it was
// paid, cancelled or expired a moment earlier), so it is never paid twice.
//
// An online order moves from awaiting_payment (or expired, for a payment that
// arrived late) to placed. An expired order gave its stock back, so it is
// taken again here; if there isn't enough any more, the order is flagged
// "needs attention" like any other shortage.
export const markOrderPaid = async (
  order: OrderLean,
  payment: PaymentRecord,
  actor: Actor | null,
  { guestToken }: { guestToken?: string } = {}
): Promise<OrderLean | null> => {
  const id = order._id.toString();
  const now = new Date();
  const becomesPlaced = UNPAID_HOLD_STATUSES.includes(order.status);

  const update: UpdateQuery<OrderAttrs> = {
    $set: {
      paymentStatus: 'paid',
      paymentMethod: payment.method,
      paidAt: now,
      expiresAt: null,
      ...(becomesPlaced ? { status: 'placed' } : {}),
    },
    $push: {
      internalNotes: { text: payment.noteText, byEmail: actor?.email ?? null, at: now },
      ...(becomesPlaced ? { statusHistory: event('placed', actor, 'Payment received') } : {}),
    },
  };

  // Claim the payment first so two admins (or an admin and the gateway) can't
  // both record it and take stock twice.
  // An online order is also matched on its status, so a payment never lands
  // on an order the expiry job or an admin cancellation just moved on.
  const claimed = await orderRepository.updateIf(
    id,
    becomesPlaced ? { paymentStatus: 'unpaid', status: order.status } : { paymentStatus: 'unpaid' },
    update
  );
  if (!claimed) return null;

  // Expiring gave the coupon use back; the customer paid the discounted price
  // anyway, so count the use again (even past the limit: the sale stands).
  if (order.status === 'expired' && order.couponCode) {
    await couponService.retakeCoupon(order.couponCode);
  }

  // Only the lines that aren't already held. Untracked items are skipped by
  // deductForOrder itself.
  const pending = order.items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !item.stockDeducted);

  let result: OrderLean = claimed;
  if (pending.length > 0) {
    const taken = await inventoryService.deductForOrder(
      stockRef(order),
      pending.map(({ item }) => ({
        itemType: item.itemType,
        item: item.item,
        title: item.title,
        quantity: item.quantity,
      })),
      actor
    );
    const set: Record<string, unknown> = {};
    if (taken.ok) {
      taken.deducted.forEach((deducted, position) => {
        if (deducted) set[`items.${pending[position]!.index}.stockDeducted`] = true;
      });
    } else {
      set.stockPending = true;
      set.needsAttention = true;
      set.attentionReason = shortageReason(taken.shortages);
    }
    if (Object.keys(set).length > 0) {
      result = (await orderRepository.updateById(id, { $set: set })) ?? claimed;
    }
  }

  if (becomesPlaced) {
    // Online: this is the moment the order becomes real (confirmation says paid).
    await announceNewOrder(result, guestToken);
  } else if (result.customerEmail && result.paymentPlan !== 'cod' && !payment.quiet) {
    // Paid outside the gateway (old WhatsApp orders, recorded by the admin):
    // the customer was told about the order already; now tell them the money
    // arrived. (COD is paid on the doorstep.)
    notify(
      sendPaymentReceivedEmail(toAdminOrderDto(result)),
      'Failed to send payment-received email'
    );
  }
  return result;
};

export const updatePayment = async (
  id: string,
  input: UpdatePaymentInput,
  actor: Actor
): Promise<AdminOrderDto> => {
  const order = await loadOrder(id);
  const next = input.paymentStatus;
  if (order.paymentStatus === next && next !== 'paid') return toAdminOrderDto(order);

  if (next === 'paid') {
    if (order.paymentStatus !== 'unpaid') {
      // Already paid: just correct the recorded method.
      if (order.paymentStatus === 'paid') {
        return saved(
          await orderRepository.updateIf(
            id,
            { paymentStatus: 'paid' },
            { $set: { paymentMethod: input.method } }
          )
        );
      }
      throw new ValidationError('Validation failed', [
        { path: 'paymentStatus', msg: 'A refunded order cannot be marked paid again' },
      ]);
    }
    if (order.status === 'cancelled') {
      throw new ValidationError('Validation failed', [
        { path: 'paymentStatus', msg: 'A cancelled order cannot be marked paid' },
      ]);
    }

    return saved(
      await markOrderPaid(
        order,
        {
          // The validator requires a method when marking paid.
          method: input.method ?? 'other',
          noteText: `Payment recorded (${input.method})${input.note ? `: ${input.note}` : ''}`,
        },
        actor
      )
    );
  }

  if (next === 'unpaid') {
    if (order.paymentStatus !== 'paid' || !['placed', 'packed'].includes(order.status)) {
      throw new ValidationError('Validation failed', [
        {
          path: 'paymentStatus',
          msg: 'Only a paid order that has not shipped can be marked unpaid',
        },
      ]);
    }
    const reverted = await orderRepository.updateIf(
      id,
      { paymentStatus: 'paid' },
      {
        $set: {
          paymentStatus: 'unpaid',
          paymentMethod: null,
          paidAt: null,
          stockPending: false,
          needsAttention: false,
          attentionReason: null,
          ...Object.fromEntries(
            order.items.map((_, index) => [`items.${index}.stockDeducted`, false])
          ),
        },
        $push: {
          internalNotes: {
            text: `Payment reverted to unpaid${input.note ? `: ${input.note}` : ''}`,
            byEmail: actor.email,
            at: new Date(),
          },
        },
      }
    );
    if (reverted) {
      await inventoryService.restoreForOrder(
        stockRef(order),
        stockLines(order),
        'payment_reverted',
        actor
      );
    }
    return saved(reverted);
  }

  // refunded
  if (order.paymentStatus !== 'paid' || !['cancelled', 'returned'].includes(order.status)) {
    throw new ValidationError('Validation failed', [
      {
        path: 'paymentStatus',
        msg: 'Only a paid order that was cancelled or returned can be marked refunded',
      },
    ]);
  }
  // Paid on the site: send the money back through Razorpay first. If that
  // fails, the order stays "paid" so it can be tried again.
  let refundNote = '';
  const paymentId = order.gateway?.paymentId;
  if (paymentId && razorpayEnabled()) {
    const amount = input.refundAmount ?? order.total;
    if (amount > order.total) {
      throw new ValidationError('Validation failed', [
        { path: 'refundAmount', msg: `At most ₹${order.total} can be refunded` },
      ]);
    }
    const refund = await refundPayment(paymentId, toPaise(amount), {
      orderNumber: order.orderNumber,
    });
    refundNote = ` (Razorpay refund ${refund.id}, ₹${amount})`;
  }
  const refunded = await orderRepository.updateIf(
    id,
    { paymentStatus: 'paid' },
    {
      $set: { paymentStatus: 'refunded', needsAttention: false, attentionReason: null },
      $push: {
        internalNotes: {
          text: `Marked refunded${refundNote}${input.note ? `: ${input.note}` : ''}`,
          byEmail: actor.email,
          at: new Date(),
        },
      },
    }
  );
  // The part paid by gift card goes back on the card, never out as money
  // (the refund policy says so). A cancelled order's went back already.
  if (refunded) await refundOrderGiftCard(order);
  return saved(refunded);
};

// ── Admin: other edits ──────────────────────────────────────────────────────

export const updateDeliveryCharge = async (
  id: string,
  deliveryCharge: number,
  actor: Actor
): Promise<AdminOrderDto> => {
  const order = await loadOrder(id);
  if (order.channel === 'online') {
    // The customer is charged the total shown at checkout; changing it here
    // would no longer match what the payment gateway collects.
    throw new ValidationError('Validation failed', [
      {
        path: 'deliveryCharge',
        msg: 'Online orders are charged the total shown at checkout, so the delivery charge cannot be changed',
      },
    ]);
  }
  if (order.paymentStatus !== 'unpaid' || order.status === 'cancelled') {
    throw new ValidationError('Validation failed', [
      { path: 'deliveryCharge', msg: 'The delivery charge can only be changed before payment' },
    ]);
  }
  return saved(
    await orderRepository.updateIf(
      id,
      { paymentStatus: 'unpaid' },
      {
        $set: {
          deliveryCharge,
          total:
            order.subtotal -
            (order.discount ?? 0) +
            (order.codFee ?? 0) +
            (order.giftWrapFee ?? 0) +
            deliveryCharge -
            (order.giftCardAmount ?? 0),
        },
        $push: {
          internalNotes: {
            text: `Delivery charge changed from Rs ${order.deliveryCharge} to Rs ${deliveryCharge}`,
            byEmail: actor.email,
            at: new Date(),
          },
        },
      }
    )
  );
};

export const addInternalNote = async (
  id: string,
  text: string,
  actor: Actor
): Promise<AdminOrderDto> => {
  await loadOrder(id);
  return saved(
    await orderRepository.updateById(id, {
      $push: { internalNotes: { text, byEmail: actor.email, at: new Date() } },
    })
  );
};

export const resolveAttention = async (
  id: string,
  input: ResolveAttentionInput,
  actor: Actor
): Promise<AdminOrderDto> => {
  const order = await loadOrder(id);
  if (!order.needsAttention) return toAdminOrderDto(order);

  const set: Record<string, unknown> = { needsAttention: false, attentionReason: null };

  if (order.stockPending && !input.skipStock) {
    const pending = order.items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => !item.stockDeducted);
    const result = await inventoryService.deductForOrder(
      stockRef(order),
      pending.map(({ item }) => ({
        itemType: item.itemType,
        item: item.item,
        title: item.title,
        quantity: item.quantity,
      })),
      actor
    );
    if (!result.ok) {
      throw new ConflictError(shortageReason(result.shortages));
    }
    result.deducted.forEach((deducted, position) => {
      set[`items.${pending[position]!.index}.stockDeducted`] = deducted;
    });
  }
  set.stockPending = false;

  const update: UpdateQuery<OrderAttrs> = {
    $set: set,
    $push: {
      internalNotes: {
        text: `Resolved: ${order.attentionReason ?? 'needs attention'}${
          input.skipStock && order.stockPending ? ' (stock not taken)' : ''
        }${input.note ? ` — ${input.note}` : ''}`,
        byEmail: actor.email,
        at: new Date(),
      },
    },
  };
  return saved(await orderRepository.updateIf(id, { needsAttention: true }, update));
};

// ── Payment window expiry ───────────────────────────────────────────────────

// Releases the stock held by online orders whose payment window has closed,
// and marks them expired. Each order is claimed with a guarded update, so it
// is safe to run on several servers at once, and a payment recorded a moment
// earlier always wins. Returns how many orders were expired.
export const expireUnpaidOrders = async (now = new Date(), batchSize = 50): Promise<number> => {
  const due = await orderRepository.findExpiredHolds(now, batchSize);
  let expired = 0;

  for (const order of due) {
    try {
      // Paid at the last moment (or the callback never came back)? Ask
      // Razorpay before letting the order go.
      if (razorpayEnabled() && order.gateway?.orderId) {
        const payments = await fetchOrderPayments(order.gateway.orderId).catch(() => []);
        const captured = payments.find((p) => p.status === 'captured');
        if (captured) {
          await recordGatewayPayment(normalizeOrder(order), captured.id);
          continue;
        }
      }
      const claimed = await orderRepository.updateIf(
        order._id.toString(),
        { status: 'awaiting_payment', paymentStatus: 'unpaid' },
        {
          $set: {
            status: 'expired',
            expiresAt: null,
            ...Object.fromEntries(
              order.items.map((_, index) => [`items.${index}.stockDeducted`, false])
            ),
          },
          $push: { statusHistory: event('expired', null, 'Payment not received in time') },
        }
      );
      if (!claimed) continue;

      await inventoryService.restoreForOrder(
        stockRef(order),
        stockLines(order),
        'order_expired',
        null
      );
      if (order.couponCode) await couponService.releaseCoupon(order.couponCode);
      await refundOrderGiftCard(order);
      expired += 1;
    } catch (error) {
      logger.error({ err: error, orderId: order._id }, 'Failed to expire unpaid order');
    }
  }
  return expired;
};

// ── Receipts ────────────────────────────────────────────────────────────────

export const getReceiptPdf = async (id: string): Promise<{ order: AdminOrderDto; pdf: Buffer }> => {
  let order = await loadOrder(id);
  if (order.paymentStatus === 'unpaid') {
    throw new ValidationError('Validation failed', [
      {
        path: 'paymentStatus',
        msg: 'A receipt can only be generated once the payment is recorded',
      },
    ]);
  }

  if (!order.receipt) {
    const { store } = await getSettings();
    const issued = await orderRepository.updateIf(
      id,
      { receipt: null },
      {
        $set: {
          receipt: { number: await generateReceiptNumber(), generatedAt: new Date(), store },
        },
      }
    );
    // Someone else issued it a moment earlier — use theirs.
    order = normalizeOrder(issued ?? (await orderRepository.findById(id))!);
  }

  const dto = toAdminOrderDto(order);
  return { order: dto, pdf: await buildReceiptPdf(dto, order.receipt!.store) };
};

// ── Customer account ────────────────────────────────────────────────────────

export interface CustomerOrderPage {
  orders: CustomerOrderDto[];
  total: number;
  page: number;
  pageSize: number;
}

export const listCustomerOrders = async (
  customerId: string,
  page: number,
  pageSize: number
): Promise<CustomerOrderPage> => {
  const { orders, total } = await orderRepository.findCustomerOrders(customerId, page, pageSize);
  const returnPolicy = await getReturnSettings();
  return {
    orders: orders.map((order) => toCustomerOrderDto(order, returnPolicy)),
    total,
    page,
    pageSize,
  };
};

// Another customer's order looks exactly like a missing one.
const loadCustomerOrder = async (customerId: string, id: string): Promise<OrderLean> => {
  const order = await loadOrder(id);
  if (!order.customer || order.customer.toString() !== customerId) {
    throw new NotFoundError('Order not found');
  }
  return order;
};

export const getCustomerOrder = async (customerId: string, id: string): Promise<CustomerOrderDto> =>
  customerDto(await loadCustomerOrder(customerId, id));

export const getCustomerReceiptPdf = async (
  customerId: string,
  id: string
): Promise<{ order: AdminOrderDto; pdf: Buffer }> => {
  await loadCustomerOrder(customerId, id);
  return getReceiptPdf(id);
};
