import mongoose, { Schema, type Types } from 'mongoose';
import { ITEM_TYPES, type ItemType } from '../../common/constants/catalog.js';

// A rating (and optional words) from a customer who received the item.
// Published straight away, or after an admin approves it when the store
// requires approval; an admin can hide one either way.
export interface ReviewAttrs {
  itemType: ItemType;
  item: Types.ObjectId;
  // English title at the time, for the admin list.
  itemTitle: string;
  customer: Types.ObjectId;
  // Shown publicly: first name and last initial ("Mehak S.").
  displayName: string;
  rating: number;
  body: string;
  isHidden: boolean;
  // False while waiting for an admin (only when approval is switched on).
  // Missing on reviews written before approval existed = approved.
  isApproved: boolean;
}

export interface ReviewLean extends ReviewAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<ReviewAttrs>(
  {
    itemType: { type: String, enum: ITEM_TYPES, required: true },
    item: { type: Schema.Types.ObjectId, required: true },
    itemTitle: { type: String, trim: true, default: '' },
    customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
    displayName: { type: String, trim: true, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    body: { type: String, trim: true, default: '' },
    isHidden: { type: Boolean, default: false },
    isApproved: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

// One review per customer per item (editing replaces it).
reviewSchema.index({ customer: 1, itemType: 1, item: 1 }, { unique: true });
reviewSchema.index({ itemType: 1, item: 1, isHidden: 1, createdAt: -1 });
reviewSchema.index({ createdAt: -1 });

const Review = mongoose.model('Review', reviewSchema);

export default Review;
