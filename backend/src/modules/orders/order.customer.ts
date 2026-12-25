// Orders as customers see them: guest links, receipts and the account pages.
// Part of the orders service; other modules import it through order.service.ts.
import NotFoundError from '../../common/errors/NotFoundError.js';
import { fieldError } from '../../common/errors/ValidationError.js';
import { getReturnSettings, getSettings } from '../settings/settings.service.js';
import * as orderRepository from './order.repository.js';
import {
  normalizeOrder,
  toAdminOrderDto,
  toCustomerOrderDto,
  type CustomerOrderDto,
  type AdminOrderDto,
} from './order.mapper.js';
import type { CancelMyOrderInput, RequestReturnInput } from './order.validators.js';
import { buildReceiptPdf } from './receipt.pdf.js';
import {
  customerDto,
  generateReceiptNumber,
  loadCustomerOrder,
  loadGuestOrder,
  loadOrder,
} from './order.helpers.js';
import { cancelLoadedOrder, requestReturnForOrder } from './order.returns.js';

// ── Guest access by private link ────────────────────────────────────────────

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

// ── Receipts ────────────────────────────────────────────────────────────────

export const getReceiptPdf = async (id: string): Promise<{ order: AdminOrderDto; pdf: Buffer }> => {
  let order = await loadOrder(id);
  if (order.paymentStatus === 'unpaid') {
    throw fieldError(
      'paymentStatus',
      'A receipt can only be generated once the payment is recorded'
    );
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

export const getCustomerOrder = async (customerId: string, id: string): Promise<CustomerOrderDto> =>
  customerDto(await loadCustomerOrder(customerId, id));

export const getCustomerReceiptPdf = async (
  customerId: string,
  id: string
): Promise<{ order: AdminOrderDto; pdf: Buffer }> => {
  await loadCustomerOrder(customerId, id);
  return getReceiptPdf(id);
};
