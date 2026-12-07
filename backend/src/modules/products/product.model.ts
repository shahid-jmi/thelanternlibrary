import mongoose, { Schema, type Types } from 'mongoose';
import { uniqueSlug } from '../../common/utils/slug.js';
import { localizedTextSchema, type LocalizedText } from '../../common/models/localizedText.js';
import { coverImageSchema, type CoverImage } from '../../common/models/coverImage.js';
import { itemImagesField, type ItemImage } from '../../common/models/itemImage.js';
import type { CategoryLean } from '../categories/category.model.js';
import { SHIPPING_CLASSES, type ShippingClass } from '../../common/constants/catalog.js';
import {
  MAX_PERSONALIZATION_MAX_LENGTH,
  MIN_PERSONALIZATION_MAX_LENGTH,
} from '../../common/constants/personalization.js';

export interface ProductAttrs {
  name: LocalizedText;
  description: LocalizedText;
  category: Types.ObjectId;
  price: number;
  // The crossed-out "was" price while on sale; null = not on sale.
  compareAtPrice: number | null;
  // Up to 5 photos, first = cover. See common/models/itemImage.ts.
  images: ItemImage[];
  // Pre-multi-image single photo; only on documents not yet migrated
  // (scripts/migrateItemImages.ts). Read through imagesOf(), never directly.
  coverImage?: CoverImage;
  isAvailable: boolean;
  isFeatured: boolean;
  // null = not tracking stock for this product yet (always orderable).
  stock: number | null;
  // null = use the store-wide default from settings.
  lowStockThreshold: number | null;
  // null = inherit the category's shipping class.
  shippingClass: ShippingClass | null;
  // Customers write a message for it (see common/constants/personalization.ts).
  // Optional: products created before this have none stored (= off).
  personalizationEnabled?: boolean;
  // What the message box is called; null = the default "Your message".
  personalizationLabel?: LocalizedText | null;
  // Most characters a message can have; null = the default.
  personalizationMaxLength?: number | null;
  // Kept in step with published reviews (reviews module).
  ratingAverage: number;
  ratingCount: number;
  // Readable URL part ("the-alchemist"), made from the English title when
  // the item is created. Optional here because the model fills it in.
  slug?: string;
  // Slugs it had before a rename, so old links still resolve.
  oldSlugs?: string[];
}

// Repository reads always populate `category`, so lean products carry the full
// category document rather than a bare ObjectId.
export interface ProductLean extends Omit<ProductAttrs, 'category'> {
  _id: Types.ObjectId;
  category: CategoryLean;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<ProductAttrs>(
  {
    name: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema, required: true },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, default: null, min: 0 },
    images: itemImagesField,
    coverImage: { type: coverImageSchema },
    isAvailable: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    stock: { type: Number, default: null, min: 0 },
    lowStockThreshold: { type: Number, default: null, min: 0 },
    shippingClass: { type: String, enum: [...SHIPPING_CLASSES, null], default: null },
    personalizationEnabled: { type: Boolean, default: false },
    personalizationLabel: { type: localizedTextSchema, default: null },
    personalizationMaxLength: {
      type: Number,
      default: null,
      min: MIN_PERSONALIZATION_MAX_LENGTH,
      max: MAX_PERSONALIZATION_MAX_LENGTH,
    },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    slug: { type: String, trim: true, lowercase: true },
    oldSlugs: { type: [String], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

productSchema.index({ category: 1, isAvailable: 1 });
productSchema.index({ isFeatured: 1 });
productSchema.index({ 'name.en': 1 });
productSchema.index({ stock: 1 });
productSchema.index({ price: 1 });
productSchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { slug: { $type: 'string' } } }
);
productSchema.index({ oldSlugs: 1 });

// Every new product gets a slug, whichever way it was created (admin form, seed,
// tests). Renames are handled by the service, which keeps the old slug.
productSchema.pre('validate', async function () {
  if (this.slug) return;
  this.slug = await uniqueSlug(
    this.constructor as Parameters<typeof uniqueSlug>[0],
    this.name?.en ?? '',
    'item'
  );
});

const Product = mongoose.model('Product', productSchema);

export default Product;
