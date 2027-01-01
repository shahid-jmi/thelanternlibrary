import mongoose, { Schema, type Types } from 'mongoose';
import { uniqueSlug } from '../../common/utils/slug.js';
import type { BookGenre, BookLanguage } from './book.constants.js';
import { SHIPPING_CLASSES, type ShippingClass } from '../../common/constants/catalog.js';
import { itemImagesField, type ItemImage } from '../../common/models/itemImage.js';

export interface LocalizedText {
  en: string;
  ur?: string;
}

export interface CoverImage {
  url: string;
  key: string | null;
}

export interface BookAttrs {
  title: LocalizedText;
  description: LocalizedText;
  author: string;
  price: number;
  // The crossed-out "was" price while on sale; null = not on sale.
  compareAtPrice: number | null;
  genre: BookGenre;
  // Up to 5 photos, first = cover. See common/models/itemImage.ts.
  images: ItemImage[];
  // Pre-multi-image single photo; only on documents not yet migrated
  // (scripts/migrateItemImages.ts). Read through imagesOf(), never directly.
  coverImage?: CoverImage;
  isAvailable: boolean;
  isFeatured: boolean;
  language: BookLanguage;
  // null = not tracking stock for this book yet (always orderable).
  stock: number | null;
  // null = use the store-wide default from settings.
  lowStockThreshold: number | null;
  // null = the default ("standard").
  shippingClass: ShippingClass | null;
  // Kept in step with published reviews (reviews module), so lists can show
  // stars without a second query.
  ratingAverage: number;
  ratingCount: number;
  // Readable URL part ("the-alchemist"), made from the English title when
  // the item is created. Optional here because the model fills it in.
  slug?: string;
  // Slugs it had before a rename, so old links still resolve.
  oldSlugs?: string[];
}

export interface BookLean extends BookAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const localizedTextSchema = new Schema<LocalizedText>(
  {
    en: { type: String, required: true, trim: true },
    ur: { type: String, trim: true },
  },
  { _id: false }
);

const coverImageSchema = new Schema<CoverImage>(
  {
    url: { type: String, required: true },
    key: { type: String, default: null },
  },
  { _id: false }
);

const bookSchema = new Schema<BookAttrs>(
  {
    title: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema, required: true },
    author: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, default: null, min: 0 },
    // Slugs from the admin-managed lists (modules/book-options); the book
    // service checks they exist before saving.
    genre: { type: String, required: true, trim: true, lowercase: true },
    images: itemImagesField,
    coverImage: { type: coverImageSchema },
    isAvailable: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    language: { type: String, required: true, trim: true, lowercase: true },
    stock: { type: Number, default: null, min: 0 },
    lowStockThreshold: { type: Number, default: null, min: 0 },
    shippingClass: { type: String, enum: [...SHIPPING_CLASSES, null], default: null },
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

bookSchema.index({ genre: 1, language: 1, isAvailable: 1 });
bookSchema.index({ isFeatured: 1 });
bookSchema.index({ 'title.en': 1 });
bookSchema.index({ stock: 1 });
bookSchema.index({ price: 1 });
bookSchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { slug: { $type: 'string' } } }
);
bookSchema.index({ oldSlugs: 1 });

// Every new book gets a slug, whichever way it was created (admin form, seed,
// tests). Renames are handled by the service, which keeps the old slug.
bookSchema.pre('validate', async function () {
  if (this.slug) return;
  this.slug = await uniqueSlug(
    this.constructor as Parameters<typeof uniqueSlug>[0],
    this.title?.en ?? '',
    'book'
  );
});
bookSchema.index({ author: 1, isAvailable: 1 });

const Book = mongoose.model('Book', bookSchema);

export default Book;
