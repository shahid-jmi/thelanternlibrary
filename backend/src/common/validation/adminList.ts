import { z } from 'zod';
import { escapeRegex } from '../utils/regex.js';

// Admin lists that grow (books, products, coupons, gift cards, stock) come a
// page at a time; search and filters run in the database, so they cover
// every record, not just the page on screen.
export const ADMIN_PAGE_SIZE = 25;
export const ADMIN_MAX_PAGE_SIZE = 100;

export const adminListQuery = {
  page: z.coerce.number().int().min(1, 'page must be at least 1').default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1, `pageSize must be between 1 and ${ADMIN_MAX_PAGE_SIZE}`)
    .max(ADMIN_MAX_PAGE_SIZE, `pageSize must be between 1 and ${ADMIN_MAX_PAGE_SIZE}`)
    .default(ADMIN_PAGE_SIZE),
  search: z
    .string()
    .trim()
    .max(100, 'search must be at most 100 characters')
    .optional()
    .transform((value) => value || undefined),
};

export const adminListQuerySchema = z.object(adminListQuery);
export type AdminListQuery = z.infer<typeof adminListQuerySchema>;

export interface AdminPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** A case-insensitive "contains" match for a typed search. */
export const contains = (search: string) => ({ $regex: escapeRegex(search), $options: 'i' });

// The catalog lists' status filter (books and products).
export const CATALOG_STATUSES = ['all', 'available', 'unavailable', 'featured'] as const;
export const catalogStatusFilter = (status: (typeof CATALOG_STATUSES)[number]) =>
  status === 'available'
    ? { isAvailable: true }
    : status === 'unavailable'
      ? { isAvailable: false }
      : status === 'featured'
        ? { isFeatured: true }
        : {};
