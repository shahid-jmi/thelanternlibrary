// Small helpers the order files share: loading and saving an order, stock lines, status events, notifications.
// Part of the orders service; other modules import it through order.service.ts.
import { createHash, timingSafeEqual } from 'node:crypto';
import NotFoundError from '../../common/errors/NotFoundError.js';
import ConflictError from '../../common/errors/ConflictError.js';
import { runInBackground } from '../../common/utils/backgroundTasks.js';
import type { Actor } from '../../common/utils/actor.js';
import { nextSequence } from '../../common/models/counter.js';
import { financialYearLabel } from '../../common/utils/dates.js';
import { getReturnSettings } from '../settings/settings.service.js';
import * as inventoryService from '../inventory/inventory.service.js';
import * as orderRepository from './order.repository.js';
import {
  normalizeOrder,
  toAdminOrderDto,
  toCustomerOrderDto,
  type CustomerOrderDto,
  type AdminOrderDto,
} from './order.mapper.js';
import type { OrderLean, OrderStatus } from './order.model.js';
import * as couponService from '../coupons/coupon.service.js';
import * as giftCardService from '../gift-cards/giftCard.service.js';

export const generateOrderNumber = async (): Promise<string> =>
  `LL-${1000 + (await nextSequence('order'))}`;

export const generateReceiptNumber = async (): Promise<string> => {
  const year = financialYearLabel();
  const seq = await nextSequence(`receipt-${year}`);
  return `LL/${year}/${String(seq).padStart(4, '0')}`;
};

export const notify = (task: Promise<void>, context: string): void =>
  runInBackground(task, context);

// How long an online order holds its stock while the customer pays.
export const PAYMENT_WINDOW_MINUTES = 30;

export const hashAccessToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

// A guest's view of their own order, via the token from the private link.
// A wrong token looks exactly like a missing order.
export const loadGuestOrder = async (id: string, token: string): Promise<OrderLean> => {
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

export const loadOrder = async (id: string): Promise<OrderLean> => {
  const stored = await orderRepository.findById(id);
  if (!stored) throw new NotFoundError('Order not found');
  return normalizeOrder(stored);
};

export const event = (status: OrderStatus, actor: Actor | null, note: string | null = null) => ({
  status,
  at: new Date(),
  byEmail: actor?.email ?? null,
  note,
});

export const stockRef = (order: OrderLean) => ({ _id: order._id, orderNumber: order.orderNumber });

export const stockLines = (order: OrderLean) =>
  order.items.map((item) => ({
    itemType: item.itemType,
    item: item.item,
    title: item.title,
    quantity: item.quantity,
    stockDeducted: item.stockDeducted,
  }));

export const saved = (order: OrderLean | null): AdminOrderDto => {
  // The guarded update found nothing: someone else changed the order first.
  if (!order)
    throw new ConflictError('This order was just changed by someone else. Reload and try again.');
  return toAdminOrderDto(order);
};

// What a cancelled order's document changes to. The stock and coupon it was
// holding are given back by afterCancellation, once the change is saved, so
// a lost race (someone else moved the order first) gives back nothing twice.
export const cancellationFields = (order: OrderLean): Record<string, unknown> => ({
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

export const afterCancellation = async (order: OrderLean, actor: Actor | null): Promise<void> => {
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
export const refundOrderGiftCard = async (order: OrderLean): Promise<void> => {
  if (order.giftCardCode && (order.giftCardAmount ?? 0) > 0) {
    await giftCardService.refundGiftCard(order.giftCardCode, order.giftCardAmount, stockRef(order));
  }
};

// The customer's view of an order, with "can I return it?" decided by the
// shop's current returns settings.
export async function customerDto(order: OrderLean): Promise<CustomerOrderDto> {
  return toCustomerOrderDto(order, await getReturnSettings());
}

export const shortageReason = (shortages: inventoryService.StockShortage[]): string =>
  `Not enough stock: ${shortages
    .map((s) => `${s.title} (needed ${s.requested}, had ${s.available})`)
    .join(', ')}. Restock or source the copies, then resolve.`;

// Another customer's order looks exactly like a missing one.
export const loadCustomerOrder = async (customerId: string, id: string): Promise<OrderLean> => {
  const order = await loadOrder(id);
  if (!order.customer || order.customer.toString() !== customerId) {
    throw new NotFoundError('Order not found');
  }
  return order;
};
