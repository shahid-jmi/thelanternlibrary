import mongoose, { Schema, type Types } from 'mongoose';
import { localizedTextSchema, type LocalizedText } from '../../common/models/localizedText.js';
import { coverImageSchema, type CoverImage } from '../../common/models/coverImage.js';
import { itemImagesField, type ItemImage } from '../../common/models/itemImage.js';
import type { CategoryLean } from '../categories/category.model.js';
import { SHIPPING_CLASSES, type ShippingClass } from '../../common/constants/catalog.js';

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
  // Kept in step with published reviews (reviews module).
  ratingAverage: number;
  ratingCount: number;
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
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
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

const Product = mongoose.model('Product', productSchema);

export default Product;
