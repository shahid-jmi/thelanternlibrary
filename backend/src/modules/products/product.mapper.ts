import type { Types } from 'mongoose';
import type { LocalizedText } from '../../common/models/localizedText.js';
import {
  coverOf,
  toImageDtos,
  type CoverDto,
  type ItemImageDto,
} from '../../common/services/item-images.service.js';
import type { TranslationLanguage } from '../../common/constants/languages.js';
import { getLocalizedField } from '../../common/utils/localize.js';
import type { ProductLean } from './product.model.js';
import type { ShippingClass, StockStatus } from '../../common/constants/catalog.js';
import { getStockInfo } from '../../common/utils/stock.js';
import { DEFAULT_PERSONALIZATION_MAX_LENGTH } from '../../common/constants/personalization.js';
import { DEFAULT_SETTINGS } from '../settings/settings.model.js';

const DEFAULT_THRESHOLD = DEFAULT_SETTINGS.inventory.defaultLowStockThreshold;

export interface PublicProductCategoryDto {
  _id: Types.ObjectId;
  name: string;
  slug: string;
}

export interface AdminProductCategoryDto {
  _id: Types.ObjectId;
  name: LocalizedText;
  // Short "what's in it" line (e.g. "Phone covers") — admin lists show this.
  tagline: LocalizedText | null;
  slug: string;
  isActive: boolean;
}

export interface PublicProductDto {
  _id: Types.ObjectId;
  // For the page URL (/product/<slug>); the id for items not yet given one.
  slug: string;
  name: string;
  description: string;
  price: number;
  // Crossed-out "was" price; null = not on sale.
  compareAtPrice: number | null;
  category: PublicProductCategoryDto;
  // First image (large + small URLs), or the placeholder when there are none.
  coverImage: CoverDto;
  images: ItemImageDto[];
  isAvailable: boolean;
  isFeatured: boolean;
  stockStatus: StockStatus;
  // Only set when stock is low ("Only 2 left").
  stockRemaining: number | null;
  // Published reviews: average 1–5 (0 with none) and how many.
  ratingAverage: number;
  ratingCount: number;
  // Set when the customer writes a message for this product: what the box is
  // called (null = "Your message") and the most characters it takes.
  personalization: { label: string | null; maxLength: number } | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminProductDto extends Omit<
  PublicProductDto,
  'name' | 'description' | 'category'
> {
  name: LocalizedText;
  description: LocalizedText;
  category: AdminProductCategoryDto;
  stock: number | null;
  lowStockThreshold: number | null;
  // The product's own class; null = inherits the category's.
  shippingClass: ShippingClass | null;
  personalizationEnabled: boolean;
  personalizationLabel: LocalizedText | null;
  // null = the default limit.
  personalizationMaxLength: number | null;
}

// Defensive default for products created before isFeatured existed — .lean()
// reads don't retroactively apply schema defaults to pre-existing documents.
const isFeaturedOf = (product: ProductLean): boolean => product.isFeatured ?? false;

export const toPublicProductDto = (
  product: ProductLean,
  lang: TranslationLanguage = 'en',
  defaultLowStockThreshold: number = DEFAULT_THRESHOLD
): PublicProductDto => {
  const stockInfo = getStockInfo(product, defaultLowStockThreshold);
  return {
    _id: product._id,
    slug: product.slug ?? product._id.toString(),
    name: getLocalizedField(product.name, lang),
    description: getLocalizedField(product.description, lang),
    price: product.price,
    compareAtPrice: product.compareAtPrice ?? null,
    ratingAverage: product.ratingAverage ?? 0,
    ratingCount: product.ratingCount ?? 0,
    category: {
      _id: product.category._id,
      name: getLocalizedField(product.category.name, lang),
      slug: product.category.slug,
    },
    coverImage: coverOf(product),
    images: toImageDtos(product),
    isAvailable: product.isAvailable,
    isFeatured: isFeaturedOf(product),
    stockStatus: stockInfo.status,
    stockRemaining: stockInfo.remaining,
    personalization: product.personalizationEnabled
      ? {
          label: product.personalizationLabel
            ? getLocalizedField(product.personalizationLabel, lang)
            : null,
          maxLength: product.personalizationMaxLength ?? DEFAULT_PERSONALIZATION_MAX_LENGTH,
        }
      : null,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
};

export const toAdminProductDto = (
  product: ProductLean,
  defaultLowStockThreshold: number = DEFAULT_THRESHOLD
): AdminProductDto => {
  const stockInfo = getStockInfo(product, defaultLowStockThreshold);
  return {
    _id: product._id,
    slug: product.slug ?? product._id.toString(),
    name: product.name,
    description: product.description,
    price: product.price,
    compareAtPrice: product.compareAtPrice ?? null,
    ratingAverage: product.ratingAverage ?? 0,
    ratingCount: product.ratingCount ?? 0,
    category: {
      _id: product.category._id,
      name: product.category.name,
      tagline: product.category.tagline ?? null,
      slug: product.category.slug,
      isActive: product.category.isActive,
    },
    coverImage: coverOf(product),
    images: toImageDtos(product),
    isAvailable: product.isAvailable,
    isFeatured: isFeaturedOf(product),
    stockStatus: stockInfo.status,
    stockRemaining: stockInfo.remaining,
    stock: product.stock ?? null,
    lowStockThreshold: product.lowStockThreshold ?? null,
    shippingClass: product.shippingClass ?? null,
    personalization: product.personalizationEnabled
      ? {
          label: product.personalizationLabel?.en ?? null,
          maxLength: product.personalizationMaxLength ?? DEFAULT_PERSONALIZATION_MAX_LENGTH,
        }
      : null,
    personalizationEnabled: product.personalizationEnabled ?? false,
    personalizationLabel: product.personalizationLabel ?? null,
    personalizationMaxLength: product.personalizationMaxLength ?? null,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
};
