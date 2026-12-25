// The admin side of an order: listing and reading, status changes, delivery charge, notes and attention flags.
// Part of the orders service; other modules import it through order.service.ts.
import { type UpdateQuery } from 'mongoose';
import { fieldError } from '../../common/errors/ValidationError.js';
import ConflictError from '../../common/errors/ConflictError.js';
import type { Actor } from '../../common/utils/actor.js';
import { getReturnSettings } from '../settings/settings.service.js';
import * as inventoryService from '../inventory/inventory.service.js';
import {
  sendOrderCancelledEmail,
  sendOrderDeliveredEmail,
  sendOrderShippedEmail,
} from './order.emails.js';
import * as orderRepository from './order.repository.js';
import { toAdminOrderDto, type AdminOrderDto } from './order.mapper.js';
import type { OrderAttrs, OrderStatus } from './order.model.js';
import type {
  ListAdminOrdersQuery,
  OrderView,
  ResolveAttentionInput,
  UpdateOrderStatusInput,
} from './order.validators.js';
import { ORDER_VIEWS } from './order.validators.js';
import {
  afterCancellation,
  cancellationFields,
  event,
  loadOrder,
  notify,
  saved,
  shortageReason,
  stockRef,
} from './order.helpers.js';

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

export const updateOrderStatus = async (
  id: string,
  input: UpdateOrderStatusInput,
  actor: Actor
): Promise<AdminOrderDto> => {
  const order = await loadOrder(id);
  const next = input.status;

  if (order.status === next) return toAdminOrderDto(order);

  if (!ALLOWED_TRANSITIONS[order.status].includes(next)) {
    throw fieldError('status', `An order that is ${order.status} cannot be marked ${next}`);
  }

  // Cash-on-delivery orders ship unpaid; the courier collects the money.
  if (next === 'shipped' && order.paymentStatus !== 'paid' && order.paymentPlan !== 'cod') {
    throw fieldError('status', 'Record the payment before marking the order shipped');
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
    throw fieldError(
      'deliveryCharge',
      'Online orders are charged the total shown at checkout, so the delivery charge cannot be changed'
    );
  }
  if (order.paymentStatus !== 'unpaid' || order.status === 'cancelled') {
    throw fieldError('deliveryCharge', 'The delivery charge can only be changed before payment');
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
