import mongoose, { Schema, type Types } from 'mongoose';
import { localizedTextSchema, type LocalizedText } from '../../common/models/localizedText.js';
import { coverImageSchema, type CoverImage } from '../../common/models/coverImage.js';
import { CATEGORY_SLUG_PATTERN } from './category.constants.js';
import { SHIPPING_CLASSES, type ShippingClass } from '../../common/constants/catalog.js';

export interface CategoryAttrs {
  name: LocalizedText;
  slug: string;
  // Required for new and edited categories (see category.validators.ts);
  // optional here only because older categories may not have one stored.
  tagline?: LocalizedText;
  // Longer copy shown on the category's own detail page (above its product
  // grid) — tagline is the short line shown on the homepage tile.
  description?: LocalizedText;
  // Optional (not `required`) because categories created before this field
  // existed have no coverImage stored — .lean() reads don't retroactively
  // apply schema defaults, so callers must fall back defensively (see
  // category.mapper.ts). New categories always get one, real or placeholder.
  coverImage?: CoverImage;
  isActive: boolean;
  // Default parcel size for products in this category. Optional because
  // categories created before this field existed have none stored.
  shippingClass?: ShippingClass;
}

export interface CategoryLean extends CategoryAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<CategoryAttrs>(
  {
    name: { type: localizedTextSchema, required: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: CATEGORY_SLUG_PATTERN,
    },
    tagline: { type: localizedTextSchema },
    description: { type: localizedTextSchema },
    coverImage: { type: coverImageSchema },
    isActive: { type: Boolean, default: true },
    shippingClass: { type: String, enum: SHIPPING_CLASSES, default: 'standard' },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

categorySchema.index({ isActive: 1 });

const Category = mongoose.model('Category', categorySchema);

export default Category;
