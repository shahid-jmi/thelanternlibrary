import type { FilterQuery, SortOrder, Types, UpdateQuery } from 'mongoose';
import Order, { type OrderAttrs, type OrderLean, type OrderStatus } from './order.model.js';
import type { OrderView } from './order.validators.js';
import { escapeRegex } from '../../common/utils/regex.js';

export type CreateOrderPayload = Omit<
  OrderAttrs,
  | 'status'
  | 'statusHistory'
  | 'paymentStatus'
  | 'paymentMethod'
  | 'paidAt'
  | 'stockPending'
  | 'shipment'
  | 'internalNotes'
  | 'needsAttention'
  | 'attentionReason'
  | 'receipt'
  | 'isLegacy'
>;

export interface AdminOrderListFilters {
  view: OrderView;
  search?: string;
  sort: 'newest' | 'oldest';
  page: number;
  pageSize: number;
}

// Online orders that were never paid. Kept out of every other view (and the
// dashboard) so packing only ever sees real, paid-for orders.
export const UNPAID_HOLD_STATUSES: OrderStatus[] = ['awaiting_payment', 'expired'];

// Old single-book orders store their status as pending/paid/cancelled; the
// view filters match those too until the migration has run.
export const viewQuery = (view: OrderView): FilterQuery<OrderAttrs> => {
  switch (view) {
    case 'to_ship':
      return { status: { $in: ['placed', 'packed', 'pending'] } };
    case 'shipped':
      return { status: 'shipped' };
    case 'delivered':
      return { status: { $in: ['delivered', 'paid'] } };
    case 'returned':
      return { status: 'returned' };
    case 'cancelled':
      return { status: 'cancelled' };
    case 'awaiting_payment':
      return { status: 'awaiting_payment' };
    case 'expired':
      return { status: 'expired' };
    case 'attention':
      return { needsAttention: true };
    case 'unpaid':
      return {
        paymentStatus: { $in: ['unpaid', null] },
        status: { $in: ['placed', 'packed', 'pending'] },
      };
    default:
      return { status: { $nin: UNPAID_HOLD_STATUSES } };
  }
};

export const createOrder = async (
  payload: CreateOrderPayload & { _id?: Types.ObjectId },
  status: Extract<OrderStatus, 'placed' | 'awaiting_payment'> = 'placed'
): Promise<OrderLean> => {
  const created = await Order.create({
    ...payload,
    status,
    statusHistory: [{ status, at: new Date(), byEmail: null, note: null }],
  });
  return created.toObject() as unknown as OrderLean;
};

export const findById = async (id: string): Promise<OrderLean | null> =>
  Order.findById(id).lean<OrderLean>().exec();

export const findAdminOrders = async (
  filters: AdminOrderListFilters
): Promise<{ orders: OrderLean[]; total: number }> => {
  const query: FilterQuery<OrderAttrs> = viewQuery(filters.view);

  if (filters.search) {
    const pattern = { $regex: escapeRegex(filters.search), $options: 'i' };
    query.$or = [
      { orderNumber: pattern },
      { customerName: pattern },
      { customerPhone: pattern },
      { 'items.title': pattern },
      // Unmigrated single-book orders.
      { bookTitle: pattern },
    ] as FilterQuery<OrderAttrs>[];
  }

  const sort: Record<string, SortOrder> = { createdAt: filters.sort === 'oldest' ? 1 : -1 };
  const [orders, total] = await Promise.all([
    Order.find(query)
      .sort(sort)
      .skip((filters.page - 1) * filters.pageSize)
      .limit(filters.pageSize)
      .lean<OrderLean[]>()
      .exec(),
    Order.countDocuments(query).exec(),
  ]);
  return { orders, total };
};

export const findCustomerOrders = async (
  customerId: string,
  page: number,
  pageSize: number
): Promise<{ orders: OrderLean[]; total: number }> => {
  const query = { customer: customerId };
  const [orders, total] = await Promise.all([
    Order.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean<OrderLean[]>()
      .exec(),
    Order.countDocuments(query).exec(),
  ]);
  return { orders, total };
};

export const countByView = async (view: OrderView): Promise<number> =>
  Order.countDocuments(viewQuery(view)).exec();

// Applies an update only if the order still matches `guard` — e.g. still
// unpaid — so two admins acting at once can't both apply the same change.
export const updateIf = async (
  id: string,
  guard: FilterQuery<OrderAttrs>,
  update: UpdateQuery<OrderAttrs>
): Promise<OrderLean | null> =>
  Order.findOneAndUpdate({ _id: id, ...guard }, update, { new: true, runValidators: true })
    .lean<OrderLean>()
    .exec();

export const updateById = async (
  id: string,
  update: UpdateQuery<OrderAttrs>
): Promise<OrderLean | null> => updateIf(id, {}, update);

export const sumPaidTotals = async (since: Date): Promise<number> => {
  const [result] = await Order.aggregate<{ total: number }>([
    { $match: { paymentStatus: 'paid', paidAt: { $gte: since } } },
    { $group: { _id: null, total: { $sum: '$total' } } },
  ]).exec();
  return result?.total ?? 0;
};

export const countCreatedSince = async (since: Date): Promise<number> =>
  Order.countDocuments({
    createdAt: { $gte: since },
    status: { $nin: UNPAID_HOLD_STATUSES },
  }).exec();

// Unpaid online orders whose payment window has closed, oldest first.
export const findExpiredHolds = async (now: Date, limit: number): Promise<OrderLean[]> =>
  Order.find({ status: 'awaiting_payment', expiresAt: { $lte: now } })
    .sort({ expiresAt: 1 })
    .limit(limit)
    .lean<OrderLean[]>()
    .exec();
