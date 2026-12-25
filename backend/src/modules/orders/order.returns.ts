// Cancelling an order (shop or customer) and returns.
// Part of the orders service; other modules import it through order.service.ts.
import { fieldError } from '../../common/errors/ValidationError.js';
import type { Actor } from '../../common/utils/actor.js';
import { getReturnSettings } from '../settings/settings.service.js';
import {
  sendOrderCancelledEmail,
  sendReturnDecisionEmail,
  sendShopNotice,
} from './order.emails.js';
import * as orderRepository from './order.repository.js';
import {
  customerCanCancel,
  customerCanRequestReturn,
  type CustomerOrderDto,
  type AdminOrderDto,
} from './order.mapper.js';
import type { OrderLean } from './order.model.js';
import type {
  CancelMyOrderInput,
  RequestReturnInput,
  ResolveReturnInput,
} from './order.validators.js';
import {
  afterCancellation,
  cancellationFields,
  customerDto,
  event,
  loadCustomerOrder,
  loadOrder,
  notify,
  saved,
} from './order.helpers.js';

// ── Cancelling (shop or customer) ───────────────────────────────────────────

// The customer cancels their own order, while the shop hasn't started on it.
// A paid order is flagged for the shop to refund.
export const cancelMyOrder = async (
  customerId: string,
  id: string,
  input: CancelMyOrderInput
): Promise<CustomerOrderDto> => cancelLoadedOrder(await loadCustomerOrder(customerId, id), input);

export const cancelLoadedOrder = async (
  order: OrderLean,
  input: CancelMyOrderInput
): Promise<CustomerOrderDto> => {
  const id = order._id.toString();
  if (!customerCanCancel(order)) {
    throw fieldError(
      'status',
      'This order is already being prepared, so it can no longer be cancelled here. Message us and we will help.'
    );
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

export const requestReturn = async (
  customerId: string,
  id: string,
  input: RequestReturnInput
): Promise<CustomerOrderDto> =>
  requestReturnForOrder(await loadCustomerOrder(customerId, id), input);

export const requestReturnForOrder = async (
  order: OrderLean,
  input: RequestReturnInput
): Promise<CustomerOrderDto> => {
  const id = order._id.toString();
  const policy = await getReturnSettings();
  if (!policy.enabled) {
    throw fieldError(
      'returnRequest',
      'Returns are not taken through the website right now. Please message us if something is wrong with your order.'
    );
  }
  if (!customerCanRequestReturn(order, policy)) {
    throw fieldError(
      'returnRequest',
      order.returnRequest
        ? 'A return has already been requested for this order'
        : `Returns can be requested within ${policy.windowDays} days of delivery`
    );
  }
  if (input.reason === 'changed_mind' && !policy.changeOfMind) {
    throw fieldError(
      'reason',
      'We only accept returns of damaged, wrong or not-as-described items'
    );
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
    throw fieldError('returnRequest', 'This order has no open return request');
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
