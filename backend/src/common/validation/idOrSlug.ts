import { z } from 'zod';
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from '../utils/slug.js';

// A public item address: its ObjectId (old links) or its slug.
export const idOrSlug = (message: string) =>
  z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{1,100}$/, message);

// The readable web address an admin can set on a book or product. Blank =
// keep the current one (or make one from the title for a new item).
export const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .max(SLUG_MAX_LENGTH, `Keep the address under ${SLUG_MAX_LENGTH} characters`)
  .refine((value) => value === '' || SLUG_PATTERN.test(value), {
    message: 'Use lowercase letters, numbers and single dashes (e.g. the-alchemist)',
  })
  .optional()
  .transform((value) => value || undefined);
