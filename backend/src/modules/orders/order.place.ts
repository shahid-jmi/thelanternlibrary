// Placing an order: createOrder, for every checkout channel.
// Part of the orders service; other modules import it through order.service.ts.
import { randomBytes } from 'node:crypto';
import { Types } from 'mongoose';
import ValidationError, { fieldError } from '../../common/errors/ValidationError.js';
import ConflictError from '../../common/errors/ConflictError.js';
import type { ErrorDetail } from '../../common/errors/AppError.js';
import { reportError } from '../../common/alerts/alerts.js';
import * as inventoryService from '../inventory/inventory.service.js';
import * as orderRepository from './order.repository.js';
import { normalizeOrder, toPublicOrderDto, type PublicOrderDto } from './order.mapper.js';
import type { OrderChannel, OrderItem, OrderLean, PaymentPlan } from './order.model.js';
import type { CreateOrderInput } from './order.validators.js';
import * as couponService from '../coupons/coupon.service.js';
import * as newsletterService from '../newsletter/newsletter.service.js';
import { accountShopper, type Shopper } from './firstOrder.js';
import * as giftCardService from '../gift-cards/giftCard.service.js';
import env from '../../config/env.js';
import AppError from '../../common/errors/AppError.js';
import { createRazorpayOrder, razorpayEnabled, toPaise } from '../payments/razorpay.client.js';
import {
  fingerprintOf,
  orderLinkTokenFor,
  runIdempotent,
} from '../../common/idempotency/idempotency.js';
import {
  PAYMENT_WINDOW_MINUTES,
  afterCancellation,
  cancellationFields,
  event,
  generateOrderNumber,
  hashAccessToken,
  notify,
} from './order.helpers.js';
import { buildQuote, couponProblem, hasCustomerUsed } from './order.quote.js';
import {
  announceNewOrder,
  markOrderPaid,
  paymentSessionFor,
  type PaymentSession,
} from './order.payments.js';

// ── Placing an order ────────────────────────────────────────────────────────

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

// What the customer gets back right after placing an order. The access token
// is shown only here: it is the private link to the order for guests, and only
// its hash is stored.
export type PlacedOrderDto = PublicOrderDto & {
  accessToken: string;
  expiresAt: Date | null;
  // Set when the customer pays on the site next (Razorpay).
  payment: PaymentSession | null;
};

/**
 * Places an order. With an idempotency key (the checkout's Idempotency-Key
 * header), a repeated request returns the order the first one made, with the
 * same private link, and takes nothing a second time (see idempotency.ts).
 */
export const createOrder = async (
  payload: CreateOrderInput,
  customerId: string | null = null,
  requestedChannel?: OrderChannel,
  idempotencyKey: string | null = null
): Promise<PlacedOrderDto> =>
  runIdempotent({
    kind: 'order',
    key: idempotencyKey,
    fingerprint: fingerprintOf({ payload, customerId, requestedChannel: requestedChannel ?? null }),
    run: (remember) => placeOrder(payload, customerId, requestedChannel, idempotencyKey, remember),
    replay: (orderId) => placedOrderAgain(orderId, idempotencyKey!),
  });

// What a repeated request gets: the same order, its same private link, and
// its payment window if it is still waiting to be paid.
const placedOrderAgain = async (orderId: string, key: string): Promise<PlacedOrderDto> => {
  const order = await orderRepository.findById(orderId);
  if (!order) throw new AppError('Order not found', 404);
  const normalized = normalizeOrder(order);
  const payment =
    normalized.status === 'awaiting_payment' && normalized.gateway?.orderId && razorpayEnabled()
      ? await paymentSessionFor(normalized)
      : null;
  return {
    ...toPublicOrderDto(normalized),
    accessToken: orderLinkTokenFor(key),
    expiresAt: normalized.expiresAt ?? null,
    payment,
  };
};

const placeOrder = async (
  payload: CreateOrderInput,
  customerId: string | null,
  requestedChannel: OrderChannel | undefined,
  idempotencyKey: string | null,
  remember: (orderId: string) => Promise<void>
): Promise<PlacedOrderDto> => {
  // Everything known about who is buying: the account (with its own email
  // and phone) and the details on this order.
  const account = customerId && payload.couponCode ? await accountShopper(customerId) : null;
  const shopper: Shopper = {
    customerId,
    phones: [payload.customerPhone, ...(account?.phones ?? [])],
    emails: [payload.customerEmail, ...(account?.emails ?? [])],
  };
  const quote = await buildQuote(payload.items, {
    country: payload.country,
    state: payload.state,
    couponCode: payload.couponCode,
    paymentPlan: payload.paymentPlan,
    deliverySpeed: payload.deliverySpeed,
    giftWrap: payload.giftWrap,
    giftCardCode: payload.giftCardCode,
    shopper,
  });
  const cod = payload.paymentPlan === 'cod';
  // Only a gift card can bring the total to nothing (a sold-out line also
  // prices at zero, and is reported as out of stock below).
  if (cod && quote.total === 0 && quote.giftCardAmount > 0) {
    throw fieldError(
      'paymentPlan',
      'Your gift card covers the whole order, so there is nothing to pay on delivery'
    );
  }
  let channel = requestedChannel ?? checkoutChannelFor(payload.paymentPlan, quote.total);
  if (channel === 'online' && !requestedChannel && !razorpayEnabled()) {
    if (!manualPrepaidAllowed) {
      throw new AppError('Online payment is not available right now. Please try again later.', 503);
    }
    channel = 'whatsapp';
  }
  if (quote.deliveryError) {
    throw fieldError('country', quote.deliveryError);
  }
  if (payload.deliverySpeed === 'express' && quote.deliverySpeed !== 'express') {
    throw fieldError(
      'deliverySpeed',
      'Express delivery is not available for this address. Please choose standard delivery.'
    );
  }
  if (cod && !quote.cod.available) {
    throw fieldError('paymentPlan', quote.cod.reason ?? 'Cash on delivery is not available');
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
    throw fieldError('giftCardCode', quote.giftCardError);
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

  // Keyed orders get a link derived from the key, so a repeated request can
  // return the same link (only its hash is stored either way).
  const accessToken = idempotencyKey
    ? orderLinkTokenFor(idempotencyKey)
    : randomBytes(24).toString('base64url');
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
  // From here a repeated request gets this order back.
  await remember(order._id.toString());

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
      reportError(error, 'Could not start Razorpay payment', 'payment', {
        orderNumber: order.orderNumber,
      });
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
