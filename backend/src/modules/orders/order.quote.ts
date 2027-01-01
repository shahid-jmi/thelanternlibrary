// Pricing a cart: lines, delivery, COD, coupons and gift wrap (quoteOrder and the quote createOrder builds on).
// Part of the orders service; other modules import it through order.service.ts.
import { Types } from 'mongoose';
import { fieldError } from '../../common/errors/ValidationError.js';
import type { ItemType, ShippingClass } from '../../common/constants/catalog.js';
import { itemKey, loadCatalogItems, type CatalogItem } from '../catalog/catalog.service.js';
import { messageLength } from '../../common/constants/personalization.js';
import { getSettings } from '../settings/settings.service.js';
import type { CodSettings } from '../settings/settings.model.js';
import {
  calculateDelivery,
  calculateInternationalDelivery,
  freeDeliveryThresholdFor,
  type DeliveryQuote,
  type DeliveryRegionKey,
} from './delivery.js';
import { HOME_COUNTRY, type ShippingZone } from './countries.js';
import type { DeliverySpeed, PaymentPlan } from './order.model.js';
import type { OrderLineInput, QuoteOrderInput } from './order.validators.js';
import * as couponService from '../coupons/coupon.service.js';
import * as giftCardService from '../gift-cards/giftCard.service.js';
import Order from './order.model.js';
import { accountShopper, type Shopper } from './firstOrder.js';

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
  // Who is buying, for codes limited to signed-in customers or first orders.
  // null: a guest not yet known (a cart quote).
  shopper?: Shopper | null;
}

export const buildQuote = async (
  items: OrderLineInput[],
  {
    country = HOME_COUNTRY,
    state,
    couponCode,
    paymentPlan = 'prepaid',
    deliverySpeed = 'standard',
    giftWrap: wantsGiftWrap = false,
    giftCardCode,
    shopper = null,
  }: QuoteOptions = {}
): Promise<BuiltQuote> => {
  const [lines, settings] = await Promise.all([priceLines(items), getSettings()]);
  const orderable = lines.filter((line) => !line.problem);
  const subtotal = orderable.reduce((sum, line) => sum + line.lineTotal, 0);

  let couponCheck = couponCode ? await couponService.checkCoupon(couponCode, subtotal) : null;
  if (couponCheck?.ok) {
    const problem = await couponService.couponShopperProblem(couponCheck.coupon, shopper);
    if (problem) couponCheck = { ok: false, error: problem };
  }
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

export const quoteOrder = async (
  input: QuoteOrderInput,
  customerId: string | null = null
): Promise<OrderQuote> => {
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
    // Only looked up when there's a code to check it against.
    shopper: customerId && input.couponCode ? await accountShopper(customerId) : null,
  });
  return quote;
};

// A code marked once-per-customer: has this account, or this phone number,
// already used it on an order that wasn't cancelled or left to expire?
export const hasCustomerUsed = async (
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

export const couponProblem = (msg: string) => fieldError('couponCode', msg);
