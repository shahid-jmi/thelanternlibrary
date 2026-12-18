import { Types } from 'mongoose';
import NotFoundError from '../../common/errors/NotFoundError.js';
import ForbiddenError from '../../common/errors/ForbiddenError.js';
import Book from '../books/book.model.js';
import Product from '../products/product.model.js';
import Order from '../orders/order.model.js';
import Customer, { type CustomerLean } from '../customers/customer.model.js';
import { loadCatalogItem, type ItemRef } from '../catalog/catalog.service.js';
import Review, { type ReviewLean } from './review.model.js';
import type {
  ListAdminReviewsQuery,
  ListItemReviewsQuery,
  ModerateReviewInput,
  UpsertReviewInput,
} from './review.validators.js';
import env from '../../config/env.js';
import { runInBackground } from '../../common/utils/backgroundTasks.js';
import { sendMail } from '../../common/services/mail.service.js';
import { getSettings } from '../settings/settings.service.js';

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface PublicReviewDto {
  _id: Types.ObjectId;
  displayName: string;
  rating: number;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ItemReviewPage {
  reviews: PublicReviewDto[];
  total: number;
  page: number;
  pageSize: number;
  // Across all visible reviews, not just this page.
  average: number;
  // How many 5-star, 4-star … 1-star reviews (index 0 = 1 star).
  distribution: [number, number, number, number, number];
}

export interface AdminReviewDto extends PublicReviewDto {
  itemType: ReviewLean['itemType'];
  itemId: Types.ObjectId;
  itemTitle: string;
  customerId: Types.ObjectId;
  isHidden: boolean;
  isApproved: boolean;
}

const toPublicReviewDto = (review: ReviewLean): PublicReviewDto => ({
  _id: review._id,
  displayName: review.displayName,
  rating: review.rating,
  body: review.body,
  createdAt: review.createdAt,
  updatedAt: review.updatedAt,
});

const toAdminReviewDto = (review: ReviewLean): AdminReviewDto => ({
  ...toPublicReviewDto(review),
  itemType: review.itemType,
  itemId: review.item,
  itemTitle: review.itemTitle,
  customerId: review.customer,
  isHidden: review.isHidden,
  isApproved: review.isApproved !== false,
});

// "Mehak Shafi" → "Mehak S." — enough to feel real without a full name.
export const displayNameFor = (name: string): string => {
  const [first, ...rest] = name.trim().split(/\s+/).filter(Boolean);
  if (!first) return 'A reader';
  const last = rest.at(-1);
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
};

const visibleFor = (ref: ItemRef) => ({
  itemType: ref.itemType,
  item: new Types.ObjectId(ref.itemId),
  isHidden: false,
  // Reviews written before approval existed have no isApproved: approved.
  isApproved: { $ne: false },
});

// Keeps the item's ratingAverage / ratingCount in step with its visible
// reviews, so lists and cards can show stars without counting each time.
export const refreshItemRating = async (ref: ItemRef): Promise<void> => {
  const [stats] = await Review.aggregate<{ average: number; count: number }>([
    { $match: visibleFor(ref) },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]).exec();
  const update = {
    ratingAverage: stats ? Math.round(stats.average * 10) / 10 : 0,
    ratingCount: stats?.count ?? 0,
  };
  const model = ref.itemType === 'book' ? Book : Product;
  await (model as typeof Book).updateOne({ _id: ref.itemId }, { $set: update }).exec();
};

// ── Public ──────────────────────────────────────────────────────────────────

export const listItemReviews = async (query: ListItemReviewsQuery): Promise<ItemReviewPage> => {
  const { page, pageSize } = query;
  const match = visibleFor(query);
  const [reviews, total, buckets] = await Promise.all([
    Review.find(match)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean<ReviewLean[]>()
      .exec(),
    Review.countDocuments(match).exec(),
    Review.aggregate<{ _id: number; count: number }>([
      { $match: match },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]).exec(),
  ]);

  const distribution: ItemReviewPage['distribution'] = [0, 0, 0, 0, 0];
  let sum = 0;
  for (const bucket of buckets) {
    distribution[bucket._id - 1] = bucket.count;
    sum += bucket._id * bucket.count;
  }

  return {
    reviews: reviews.map(toPublicReviewDto),
    total,
    page,
    pageSize,
    average: total ? Math.round((sum / total) * 10) / 10 : 0,
    distribution,
  };
};

// ── Signed-in customer ──────────────────────────────────────────────────────

// Only people who received the item can review it.
const hasReceived = async (customerId: string, ref: ItemRef): Promise<boolean> => {
  const found = await Order.exists({
    customer: new Types.ObjectId(customerId),
    status: 'delivered',
    items: { $elemMatch: { itemType: ref.itemType, item: new Types.ObjectId(ref.itemId) } },
  }).exec();
  return found !== null;
};

const findOwn = (customerId: string, ref: ItemRef) =>
  Review.findOne({
    customer: new Types.ObjectId(customerId),
    itemType: ref.itemType,
    item: new Types.ObjectId(ref.itemId),
  })
    .lean<ReviewLean>()
    .exec();

export interface MyReviewStatus {
  canReview: boolean;
  review: (PublicReviewDto & { isHidden: boolean; isApproved: boolean }) | null;
}

export const getMyReviewStatus = async (
  customerId: string,
  ref: ItemRef
): Promise<MyReviewStatus> => {
  const [received, own] = await Promise.all([
    hasReceived(customerId, ref),
    findOwn(customerId, ref),
  ]);
  return {
    canReview: received,
    review: own
      ? { ...toPublicReviewDto(own), isHidden: own.isHidden, isApproved: own.isApproved !== false }
      : null,
  };
};

export const upsertMyReview = async (
  customerId: string,
  input: UpsertReviewInput
): Promise<PublicReviewDto> => {
  const ref = { itemType: input.itemType, itemId: input.itemId };
  const [received, item, customer] = await Promise.all([
    hasReceived(customerId, ref),
    loadCatalogItem(ref),
    Customer.findById(customerId).lean<CustomerLean>().exec(),
  ]);
  if (!item) throw new NotFoundError('Item not found');
  if (!customer) throw new NotFoundError('Account not found');
  if (!received) {
    throw new ForbiddenError('You can review items once they have been delivered to you');
  }

  const { reviews: reviewSettings, notificationEmail } = await getSettings();
  const needsApproval = reviewSettings.requireApproval;
  const review = await Review.findOneAndUpdate(
    { customer: customer._id, itemType: ref.itemType, item: item._id },
    {
      $set: {
        rating: input.rating,
        body: input.body,
        itemTitle: item.title,
        displayName: displayNameFor(customer.name),
        // An edit goes back for approval too, when approval is on.
        isApproved: !needsApproval,
      },
      $setOnInsert: { isHidden: false },
    },
    { upsert: true, new: true }
  )
    .lean<ReviewLean>()
    .exec();

  await refreshItemRating(ref);
  if (needsApproval && notificationEmail) {
    runInBackground(
      sendMail({
        to: notificationEmail,
        subject: `Review waiting for approval: ${item.title}`,
        text: `${review!.displayName} rated ${item.title} ${review!.rating}/5.\n\n${review!.body}\n\nApprove or hide it in the admin: ${env.frontendUrl}/admin/dashboard?tab=reviews`,
        html: `<p>${escapeHtml(review!.displayName)} rated ${escapeHtml(item.title)} ${review!.rating}/5.</p><p>${escapeHtml(review!.body)}</p><p><a href="${env.frontendUrl}/admin/dashboard?tab=reviews">Approve or hide it in the admin</a></p>`,
      }),
      'Failed to send review notice'
    );
  }
  return toPublicReviewDto(review!);
};

export const deleteMyReview = async (customerId: string, id: string): Promise<void> => {
  const deleted = await Review.findOneAndDelete({
    _id: id,
    customer: new Types.ObjectId(customerId),
  })
    .lean<ReviewLean>()
    .exec();
  if (!deleted) throw new NotFoundError('Review not found');
  await refreshItemRating({ itemType: deleted.itemType, itemId: deleted.item.toString() });
};

// ── Admin ───────────────────────────────────────────────────────────────────

export interface AdminReviewPage {
  reviews: AdminReviewDto[];
  total: number;
  page: number;
  pageSize: number;
}

export const listAdminReviews = async (query: ListAdminReviewsQuery): Promise<AdminReviewPage> => {
  const FILTERS = {
    all: {},
    pending: { isApproved: false },
    visible: { isHidden: false, isApproved: { $ne: false } },
    hidden: { isHidden: true },
  } as const;
  const filter = FILTERS[query.status];
  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.pageSize)
      .limit(query.pageSize)
      .lean<ReviewLean[]>()
      .exec(),
    Review.countDocuments(filter).exec(),
  ]);
  return {
    reviews: reviews.map(toAdminReviewDto),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
};

// Hide/show and approve a review. Either changes whether it counts towards
// the item's rating.
export const moderateReview = async (
  id: string,
  input: ModerateReviewInput
): Promise<AdminReviewDto> => {
  const set: Partial<Pick<ReviewLean, 'isHidden' | 'isApproved'>> = {};
  if (input.isHidden !== undefined) set.isHidden = input.isHidden;
  if (input.isApproved !== undefined) set.isApproved = input.isApproved;
  const review = await Review.findByIdAndUpdate(id, { $set: set }, { new: true })
    .lean<ReviewLean>()
    .exec();
  if (!review) throw new NotFoundError('Review not found');
  await refreshItemRating({ itemType: review.itemType, itemId: review.item.toString() });
  return toAdminReviewDto(review);
};

export const deleteReview = async (id: string): Promise<void> => {
  const review = await Review.findByIdAndDelete(id).lean<ReviewLean>().exec();
  if (!review) throw new NotFoundError('Review not found');
  await refreshItemRating({ itemType: review.itemType, itemId: review.item.toString() });
};
