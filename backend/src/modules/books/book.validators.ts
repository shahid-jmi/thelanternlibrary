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
import { CATALOG_SORTS } from '../../common/constants/catalog.js';
import { bookOptionSlug } from '../book-options/bookOption.validators.js';
import {
  PUBLIC_BOOKS_DEFAULT_PAGE_SIZE,
  PUBLIC_BOOKS_MAX_PAGE_SIZE,
  TRANSLATION_LANGUAGES,
} from './book.constants.js';

const localizedText = (label: string) =>
  z.object({
    en: z
      .string({ message: `English ${label} is required` })
      .trim()
      .min(1, `English ${label} is required`),
    ur: z
      .string({ message: `Urdu ${label} must be a string` })
      .trim()
      .optional(),
  });

export const bookIdParamsSchema = z.object({
  id: objectId('Invalid book id'),
});

// Public pages are addressed by slug ("the-alchemist") or, for old links, id.
export const bookKeyParamsSchema = z.object({
  id: idOrSlug('Invalid book address'),
});

export const listPublicBooksQuerySchema = z.object({
  lang: z.enum(TRANSLATION_LANGUAGES, { message: 'Invalid translation language' }).default('en'),
  // An unknown genre or language just matches no books.
  genre: bookOptionSlug('Invalid genre').optional(),
  language: bookOptionSlug('Invalid book language').optional(),
  available: booleanFromString('available must be true or false').optional(),
  // Shoppers' "In stock only": on sale and not sold out (untracked stock counts as in stock).
  inStock: booleanFromString('inStock must be true or false').optional(),
  featured: booleanFromString('featured must be true or false').optional(),
  search: z
    .string()
    .trim()
    .min(1, 'search must be between 1 and 100 characters')
    .max(100, 'search must be between 1 and 100 characters')
    .optional(),
  sort: z.enum(CATALOG_SORTS, { message: 'Invalid sort' }).default('newest'),
  page: z.coerce.number().int().min(1, 'page must be at least 1').default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1, `pageSize must be between 1 and ${PUBLIC_BOOKS_MAX_PAGE_SIZE}`)
    .max(PUBLIC_BOOKS_MAX_PAGE_SIZE, `pageSize must be between 1 and ${PUBLIC_BOOKS_MAX_PAGE_SIZE}`)
    .default(PUBLIC_BOOKS_DEFAULT_PAGE_SIZE),
});

export const getPublicBookQuerySchema = z.object({
  lang: z.enum(TRANSLATION_LANGUAGES, { message: 'Invalid translation language' }).default('en'),
});

export const upsertBookBodySchema = z
  .object({
    title: localizedText('title'),
    description: localizedText('description'),
    author: z.string({ message: 'Author is required' }).trim().min(1, 'Author is required'),
    price: z.coerce
      .number({ message: 'Price must be a positive number' })
      .min(0, 'Price must be a positive number')
      .max(MAX_PRICE, `Price must be at most ₹${MAX_PRICE.toLocaleString('en-IN')}`)
      .int('Price must be a whole number of rupees'),
    compareAtPrice: compareAtPriceField,
    slug: slugField,
    // Must also be in the admin's lists: checked by the service.
    genre: bookOptionSlug('Genre is invalid'),
    language: bookOptionSlug('Language is invalid'),
    isAvailable: booleanFromString('isAvailable must be a boolean').optional(),
    isFeatured: booleanFromString('isFeatured must be a boolean').optional(),
    ...stockFormFields,
    imageOrder: imageOrderField,
  })
  .superRefine(checkCompareAtPrice);

export const updateAvailabilityBodySchema = z.object({
  isAvailable: booleanFromString('isAvailable must be a boolean'),
});

export const updateFeaturedBodySchema = z.object({
  isFeatured: booleanFromString('isFeatured must be a boolean'),
});

export type ListPublicBooksQuery = z.infer<typeof listPublicBooksQuerySchema>;
export type GetPublicBookQuery = z.infer<typeof getPublicBookQuerySchema>;
export type UpsertBookInput = z.infer<typeof upsertBookBodySchema>;
export type UpdateAvailabilityInput = z.infer<typeof updateAvailabilityBodySchema>;
export type UpdateFeaturedInput = z.infer<typeof updateFeaturedBodySchema>;

export const listAdminBooksQuerySchema = z.object({
  ...adminListQuery,
  genre: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((value) => value || undefined),
  status: z.enum(CATALOG_STATUSES, { message: 'Invalid status filter' }).default('all'),
});
export type ListAdminBooksQuery = z.infer<typeof listAdminBooksQuerySchema>;
