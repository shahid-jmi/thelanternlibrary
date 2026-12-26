import express, { type Request, type Response, type Router } from 'express';
import type { Types } from 'mongoose';
import asyncHandler from '../../common/utils/asyncHandler.js';
import { escapeRegex } from '../../common/utils/regex.js';
import validate from '../../common/middleware/validate.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import ConflictError from '../../common/errors/ConflictError.js';
import requireSuperAdmin from '../../common/middleware/requireSuperAdmin.js';
import Order, { type OrderLean } from '../orders/order.model.js';
import { toAdminOrderDto, type AdminOrderDto } from '../orders/order.mapper.js';
import Review, { type ReviewLean } from '../reviews/review.model.js';
import { refreshItemRating } from '../reviews/review.service.js';
import StockAlert from '../stock-alerts/stockAlert.model.js';
import NewsletterSubscriber from '../newsletter/newsletter.model.js';
import logger from '../../common/utils/logger.js';
import { verifyPassword } from '../../common/utils/passwordHash.js';
import AppError from '../../common/errors/AppError.js';
import Customer, { type CustomerAttrs, type CustomerLean } from './customer.model.js';
import { sendAccountDeletedEmail } from './customer.emails.js';
import { toCustomerDto, type CustomerDto } from './customer.service.js';
import {
  customerIdParamsSchema,
  deleteAdminCustomerQuerySchema,
  listAdminCustomersQuerySchema,
  type DeleteAdminCustomerQuery,
  type DeleteMyAccountInput,
  type ListAdminCustomersQuery,
} from './customer.validators.js';
import { findPage } from '../../common/utils/paging.js';

export interface AdminCustomerSummary extends CustomerDto {
  orderCount: number;
  // Sum of order totals with a recorded payment (refunds excluded).
  totalSpent: number;
  lastOrderAt: Date | null;
  lastLoginAt: Date | null;
}

interface OrderStats {
  _id: Types.ObjectId;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: Date;
}

const statsFor = async (ids: Types.ObjectId[]): Promise<Map<string, OrderStats>> => {
  const stats = await Order.aggregate<OrderStats>([
    { $match: { customer: { $in: ids } } },
    {
      $group: {
        _id: '$customer',
        orderCount: { $sum: 1 },
        totalSpent: {
          $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] },
        },
        lastOrderAt: { $max: '$createdAt' },
      },
    },
  ]).exec();
  return new Map(stats.map((item) => [item._id.toString(), item]));
};

const toSummary = (customer: CustomerLean, stats?: OrderStats): AdminCustomerSummary => ({
  ...toCustomerDto(customer),
  orderCount: stats?.orderCount ?? 0,
  totalSpent: stats?.totalSpent ?? 0,
  lastOrderAt: stats?.lastOrderAt ?? null,
  lastLoginAt: customer.lastLoginAt ?? null,
});

const listCustomers = async (filters: ListAdminCustomersQuery) => {
  const query = filters.search
    ? {
        $or: ['email', 'name', 'phone'].map((field) => ({
          [field]: { $regex: escapeRegex(filters.search!), $options: 'i' },
        })),
      }
    : {};
  const { items: customers, total } = await findPage<CustomerLean, CustomerAttrs>(
    Customer,
    query,
    { createdAt: -1 },
    filters
  );
  const stats = await statsFor(customers.map((customer) => customer._id));
  return {
    customers: customers.map((customer) => toSummary(customer, stats.get(customer._id.toString()))),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
  };
};

const getCustomer = async (
  id: string
): Promise<AdminCustomerSummary & { orders: AdminOrderDto[] }> => {
  const customer = await Customer.findById(id).lean<CustomerLean>().exec();
  if (!customer) throw new NotFoundError('Customer not found');
  const [stats, orders] = await Promise.all([
    statsFor([customer._id]),
    Order.find({ customer: customer._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean<OrderLean[]>()
      .exec(),
  ]);
  return {
    ...toSummary(customer, stats.get(customer._id.toString())),
    orders: orders.map(toAdminOrderDto),
  };
};

// Orders the shop still has to act on. Deleting the account mid-order would
// leave the customer unable to follow it from their account.
const OPEN_ORDER = {
  $or: [
    { status: { $in: ['awaiting_payment', 'placed', 'packed', 'shipped', 'returned'] } },
    { status: 'delivered', 'returnRequest.status': { $in: ['requested', 'approved'] } },
  ],
};

export interface DeletedCustomerResult {
  ordersKept: number;
  reviewsDeleted: number;
  reviewsKept: number;
  // Whether the "your account has been deleted" email went out.
  emailed: boolean;
}

/**
 * Deletes a customer's account on request (the privacy policy's "Deleting
 * your data"): profile, saved addresses, cart, wishlist, Google/Facebook
 * sign-in links, back-in-stock alerts and the newsletter sign-up. Orders are
 * kept for tax and accounting law with their own copy of the name and
 * address, just no longer linked to an account. Reviews stay (under first
 * name and last initial) unless the customer asked for those to go too.
 */
export const deleteCustomer = async (
  id: string,
  { deleteReviews }: DeleteAdminCustomerQuery,
  by: 'admin' | 'customer' = 'admin'
): Promise<DeletedCustomerResult> => {
  const customer = await Customer.findById(id).lean<CustomerLean>().exec();
  if (!customer) throw new NotFoundError('Customer not found');

  const open = await Order.find({ customer: customer._id, ...OPEN_ORDER })
    .select('orderNumber')
    .lean<Array<Pick<OrderLean, 'orderNumber'>>>()
    .exec();
  if (open.length > 0) {
    const numbers = open.map((o) => o.orderNumber).join(', ');
    throw new ConflictError(
      by === 'customer'
        ? `You have orders still in progress (${numbers}). You can delete your account once they are delivered or cancelled.`
        : `This customer has orders still in progress (${numbers}). Finish or cancel them first.`
    );
  }

  // The account goes last, so if anything fails the delete can simply be retried.
  const byPerson = { $or: [{ customer: customer._id }, { email: customer.email }] };
  const [orders] = await Promise.all([
    Order.updateMany({ customer: customer._id }, { $set: { customer: null } }).exec(),
    StockAlert.deleteMany(byPerson).exec(),
    NewsletterSubscriber.deleteMany(byPerson).exec(),
  ]);

  const reviews = await Review.find({ customer: customer._id }).lean<ReviewLean[]>().exec();
  if (deleteReviews && reviews.length > 0) {
    await Review.deleteMany({ customer: customer._id }).exec();
    const items = new Map(reviews.map((r) => [`${r.itemType}:${r.item.toString()}`, r] as const));
    await Promise.all(
      [...items.values()].map((r) =>
        refreshItemRating({ itemType: r.itemType, itemId: r.item.toString() })
      )
    );
  }

  await Customer.deleteOne({ _id: customer._id }).exec();
  // The deletion stands even if the email fails; the admin is told to write.
  const emailed = await sendAccountDeletedEmail(customer.email, customer.name).catch(
    (error: unknown) => {
      logger.error({ err: error }, 'Could not send the account deletion email');
      return false;
    }
  );
  return {
    emailed,
    ordersKept: orders.modifiedCount,
    reviewsDeleted: deleteReviews ? reviews.length : 0,
    reviewsKept: deleteReviews ? 0 : reviews.length,
  };
};

/**
 * A customer deleting their own account, from the account page: the same as
 * the shop deleting it (open orders block it; order records stay), after the
 * customer proves it's them again. A sign-in token alone isn't enough.
 */
export const deleteMyAccount = async (
  customerId: string,
  input: DeleteMyAccountInput
): Promise<DeletedCustomerResult> => {
  const customer = await Customer.findById(customerId).lean<CustomerLean>().exec();
  if (!customer) throw new NotFoundError('Customer not found');
  if (customer.passwordHash) {
    if (!(await verifyPassword(input.password ?? '', customer.passwordHash))) {
      throw new AppError('Password is incorrect', 400);
    }
  } else if (input.confirmEmail !== customer.email) {
    throw new AppError('Type your email address exactly as it is on your account', 400);
  }
  return deleteCustomer(customerId, { deleteReviews: input.deleteReviews }, 'customer');
};

// Customers manage their own details; the shop looks them up, and a super
// admin can delete an account when the customer asks.
export const createAdminCustomerRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/',
    validate({ query: listAdminCustomersQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await listCustomers(req.query as unknown as ListAdminCustomersQuery));
    })
  );
  router.get(
    '/:id',
    validate({ params: customerIdParamsSchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await getCustomer(req.params.id as string));
    })
  );
  router.delete(
    '/:id',
    requireSuperAdmin,
    validate({ params: customerIdParamsSchema, query: deleteAdminCustomerQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await deleteCustomer(
          req.params.id as string,
          req.query as unknown as DeleteAdminCustomerQuery
        )
      );
    })
  );
  return router;
};
