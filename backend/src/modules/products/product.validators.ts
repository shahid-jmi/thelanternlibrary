import { z } from 'zod';
import { adminListQuery, CATALOG_STATUSES } from '../../common/validation/adminList.js';
import { imageOrderField } from '../../common/validation/imageOrder.js';
import { objectId } from '../../common/validation/objectId.js';
import { idOrSlug } from '../../common/validation/idOrSlug.js';
import { booleanFromString } from '../../common/validation/booleanFromString.js';
import { stockFormFields } from '../../common/validation/stockFields.js';
import {
  checkCompareAtPrice,
  compareAtPriceField,
  MAX_PRICE,
} from '../../common/validation/pricing.js';
import { slugField } from '../../common/validation/idOrSlug.js';
import { productPersonalizationFields } from '../../common/validation/personalization.js';
import {
  CATALOG_DEFAULT_PAGE_SIZE,
  CATALOG_MAX_PAGE_SIZE,
  CATALOG_SORTS,
} from '../../common/constants/catalog.js';
import { localizedText } from '../../common/validation/localizedText.js';
import { TRANSLATION_LANGUAGES } from '../../common/constants/languages.js';
import { CATEGORY_SLUG_MAX_LENGTH } from '../categories/category.constants.js';

export const productIdParamsSchema = z.object({
  id: objectId('Invalid product id'),
});

// Public pages are addressed by slug ("the-alchemist") or, for old links, id.
export const productKeyParamsSchema = z.object({
  id: idOrSlug('Invalid product address'),
});

export const listPublicProductsQuerySchema = z.object({
  lang: z.enum(TRANSLATION_LANGUAGES, { message: 'Invalid translation language' }).default('en'),
  category: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'category must be a category slug')
    .max(CATEGORY_SLUG_MAX_LENGTH, 'category must be a category slug')
    .optional(),
  available: booleanFromString('available must be true or false').optional(),
  // Shoppers' "In stock only": on sale and not sold out (untracked stock counts as in stock).
  inStock: booleanFromString('inStock must be true or false').optional(),
  featured: booleanFromString('featured must be true or false').optional(),
  sort: z.enum(CATALOG_SORTS, { message: 'Invalid sort' }).default('newest'),
  page: z.coerce.number().int().min(1, 'page must be at least 1').default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1, `pageSize must be between 1 and ${CATALOG_MAX_PAGE_SIZE}`)
    .max(CATALOG_MAX_PAGE_SIZE, `pageSize must be between 1 and ${CATALOG_MAX_PAGE_SIZE}`)
    .default(CATALOG_DEFAULT_PAGE_SIZE),
  search: z
    .string()
    .trim()
    .min(1, 'search must be between 1 and 100 characters')
    .max(100, 'search must be between 1 and 100 characters')
    .optional(),
});

export const getPublicProductQuerySchema = z.object({
  lang: z.enum(TRANSLATION_LANGUAGES, { message: 'Invalid translation language' }).default('en'),
});

export const upsertProductBodySchema = z
  .object({
    name: localizedText('name'),
    description: localizedText('description'),
    category: objectId('Invalid category id'),
    price: z.coerce
      .number({ message: 'Price must be a positive number' })
      .min(0, 'Price must be a positive number')
      .max(MAX_PRICE, `Price must be at most ₹${MAX_PRICE.toLocaleString('en-IN')}`)
      .int('Price must be a whole number of rupees'),
    compareAtPrice: compareAtPriceField,
    slug: slugField,
    isAvailable: booleanFromString('isAvailable must be a boolean').optional(),
    isFeatured: booleanFromString('isFeatured must be a boolean').optional(),
    ...stockFormFields,
    ...productPersonalizationFields,
    imageOrder: imageOrderField,
  })
  .superRefine(checkCompareAtPrice);

export const updateAvailabilityBodySchema = z.object({
  isAvailable: booleanFromString('isAvailable must be a boolean'),
});

export const updateFeaturedBodySchema = z.object({
  isFeatured: booleanFromString('isFeatured must be a boolean'),
});

export type ListPublicProductsQuery = z.infer<typeof listPublicProductsQuerySchema>;
export type GetPublicProductQuery = z.infer<typeof getPublicProductQuerySchema>;
export type UpsertProductInput = z.infer<typeof upsertProductBodySchema>;
export type UpdateAvailabilityInput = z.infer<typeof updateAvailabilityBodySchema>;
export type UpdateFeaturedInput = z.infer<typeof updateFeaturedBodySchema>;

export const listAdminProductsQuerySchema = z.object({
  ...adminListQuery,
  category: objectId('Invalid category id').optional(),
  status: z.enum(CATALOG_STATUSES, { message: 'Invalid status filter' }).default('all'),
});
export type ListAdminProductsQuery = z.infer<typeof listAdminProductsQuerySchema>;
