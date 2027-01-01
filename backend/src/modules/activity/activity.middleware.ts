import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import logger from '../../common/utils/logger.js';
import { reserveBackgroundTask } from '../../common/utils/backgroundTasks.js';
import Book from '../books/book.model.js';
import Product from '../products/product.model.js';
import Category from '../categories/category.model.js';
import BookOption from '../book-options/bookOption.model.js';
import Coupon from '../coupons/coupon.model.js';
import Order from '../orders/order.model.js';
import AdminActivity from './activity.model.js';
import { describeActivity, type DescribeInput } from './activity.describe.js';

const isId = (value: string | undefined): value is string =>
  Boolean(value && Types.ObjectId.isValid(value) && /^[a-f\d]{24}$/i.test(value));

// The item's name (and price) before the change, so the log can say what it
// was called even after a delete, and "₹400 → ₹350" after a price edit.
const loadBefore = async (path: string): Promise<DescribeInput['before']> => {
  const [resource, a, b, c] = path.split('/').filter(Boolean);
  try {
    if (resource === 'books' && isId(a)) {
      const book = await Book.findById(a).select('title price').lean();
      return book ? { label: book.title.en, price: book.price } : null;
    }
    if (resource === 'products' && isId(a)) {
      const product = await Product.findById(a).select('name price').lean();
      return product ? { label: product.name.en, price: product.price } : null;
    }
    if (resource === 'categories' && isId(a)) {
      const category = await Category.findById(a).select('name').lean();
      return category ? { label: category.name.en } : null;
    }
    if (resource === 'book-options' && isId(a)) {
      const option = await BookOption.findById(a).select('name').lean();
      return option ? { label: option.name.en } : null;
    }
    if (resource === 'coupons' && isId(a)) {
      const coupon = await Coupon.findById(a).select('code').lean();
      return coupon ? { label: coupon.code } : null;
    }
    if (resource === 'orders' && isId(a)) {
      const order = await Order.findById(a).select('orderNumber').lean();
      return order ? { label: order.orderNumber } : null;
    }
    // inventory/<book|product>/<id>/adjustments
    if (resource === 'inventory' && isId(b) && c === 'adjustments') {
      const model = a === 'book' ? Book : Product;
      const item = await (model as typeof Book).findById(b).lean();
      if (!item) return null;
      const label =
        a === 'book' ? item.title.en : (item as unknown as { name: { en: string } }).name.en;
      return { label };
    }
  } catch (error) {
    logger.warn({ err: error, path }, 'Could not load item for the activity log');
  }
  return null;
};

/**
 * Records every successful admin change (not reads, not sign-in) once the
 * response has gone out. Mounted in front of all /admin routes; it never
 * delays or fails the request itself.
 */
export const recordAdminActivity = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const path = req.path.replace(/^\/+/, '');
  if (
    req.method === 'GET' ||
    req.method === 'HEAD' ||
    req.method === 'OPTIONS' ||
    path.startsWith('auth') ||
    // Nothing is recorded without a signed-in admin, so a request with no
    // token mustn't cost a database read before it is refused.
    !req.header('Authorization')?.startsWith('Bearer ')
  ) {
    next();
    return;
  }

  const before =
    req.method === 'POST' && !path.startsWith('inventory') && !path.startsWith('orders')
      ? null
      : await loadBefore(path);

  // Reserved now, while the request is still open, so a Lambda container
  // waits for the log entry even though it's only written once the response
  // has finished.
  const settle = reserveBackgroundTask('Failed to record admin activity');
  res.on('finish', () => {
    const admin = req.admin;
    if (res.statusCode >= 400 || !admin) {
      settle();
      return;
    }
    const described = describeActivity({
      method: req.method,
      path,
      body: (req.body ?? {}) as Record<string, unknown>,
      before,
    });
    settle(() =>
      AdminActivity.create({
        ...described,
        adminId: new Types.ObjectId(admin.id),
        adminEmail: admin.email,
        method: req.method,
        path: `/admin/${path}`,
      })
    );
  });
  // Aborted before finishing: nothing to record.
  res.on('close', () => settle());
  next();
};
