// Payments: Razorpay checkout and webhook, the admin recording or correcting a payment, and expiring unpaid orders.
// Part of the orders service; other modules import it through order.service.ts.
import { type UpdateQuery } from 'mongoose';
import NotFoundError from '../../common/errors/NotFoundError.js';
import { fieldError } from '../../common/errors/ValidationError.js';
import logger from '../../common/utils/logger.js';
import type { Actor } from '../../common/utils/actor.js';
import { getSettings } from '../settings/settings.service.js';
import * as inventoryService from '../inventory/inventory.service.js';
import {
  sendNewOrderAlert,
  sendOrderConfirmationEmail,
  sendPaymentReceivedEmail,
} from './order.emails.js';
import * as orderRepository from './order.repository.js';
import {
  normalizeOrder,
  toAdminOrderDto,
  type CustomerOrderDto,
  type AdminOrderDto,
} from './order.mapper.js';
import type { OrderAttrs, OrderLean, PaymentMethod } from './order.model.js';
import { UNPAID_HOLD_STATUSES } from './order.repository.js';
import type { UpdatePaymentInput } from './order.validators.js';
import { clearCart } from '../customers/customer.cart.js';
import * as couponService from '../coupons/coupon.service.js';
import env from '../../config/env.js';
import {
  fetchOrderPayments,
  isValidPaymentSignature,
  razorpayEnabled,
  refundPayment,
  toPaise,
} from '../payments/razorpay.client.js';
import Order from './order.model.js';
import {
  customerDto,
  event,
  loadCustomerOrder,
  loadGuestOrder,
  loadOrder,
  notify,
  refundOrderGiftCard,
  saved,
  shortageReason,
  stockLines,
  stockRef,
} from './order.helpers.js';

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

export const paymentSessionFor = async (order: OrderLean): Promise<PaymentSession> => {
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
    throw fieldError('status', 'This order is not waiting for payment');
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
    throw fieldError(
      'payment',
      'We could not verify this payment. If money left your account, message us.'
    );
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
export const announceNewOrder = async (order: OrderLean, guestToken?: string): Promise<void> => {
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

// ── Admin: payment ──────────────────────────────────────────────────────────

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
      throw fieldError('paymentStatus', 'A refunded order cannot be marked paid again');
    }
    if (order.status === 'cancelled') {
      throw fieldError('paymentStatus', 'A cancelled order cannot be marked paid');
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
      throw fieldError(
        'paymentStatus',
        'Only a paid order that has not shipped can be marked unpaid'
      );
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
    throw fieldError(
      'paymentStatus',
      'Only a paid order that was cancelled or returned can be marked refunded'
    );
  }
  // Paid on the site: send the money back through Razorpay first. If that
  // fails, the order stays "paid" so it can be tried again.
  let refundNote = '';
  const paymentId = order.gateway?.paymentId;
  if (paymentId && razorpayEnabled()) {
    const amount = input.refundAmount ?? order.total;
    if (amount > order.total) {
      throw fieldError('refundAmount', `At most ₹${order.total} can be refunded`);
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
