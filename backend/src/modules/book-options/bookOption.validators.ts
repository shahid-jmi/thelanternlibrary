import { z } from 'zod';
import { objectId } from '../../common/validation/objectId.js';
import { booleanFromString } from '../../common/validation/booleanFromString.js';
import { TRANSLATION_LANGUAGES } from '../../common/constants/languages.js';
import {
  BOOK_OPTION_KINDS,
  BOOK_OPTION_NAME_MAX_LENGTH,
  BOOK_OPTION_SLUG_MAX_LENGTH,
  BOOK_OPTION_SLUG_PATTERN,
} from './bookOption.constants.js';

/**
 * A genre or language as a book (or a filter) gives it: checked for shape
 * here; whether it exists is checked against the database by the service.
 */
export const bookOptionSlug = (message: string) =>
  z
    .string({ message })
    .trim()
    .toLowerCase()
    .min(1, message)
    .max(BOOK_OPTION_SLUG_MAX_LENGTH, message)
    .regex(BOOK_OPTION_SLUG_PATTERN, message);

const nameField = z.object({
  en: z
    .string({ message: 'English name is required' })
    .trim()
    .min(1, 'English name is required')
    .max(
      BOOK_OPTION_NAME_MAX_LENGTH,
      `Name must be at most ${BOOK_OPTION_NAME_MAX_LENGTH} characters`
    ),
  ur: z
    .string({ message: 'Urdu name must be text' })
    .trim()
    .max(
      BOOK_OPTION_NAME_MAX_LENGTH,
      `Name must be at most ${BOOK_OPTION_NAME_MAX_LENGTH} characters`
    )
    .optional(),
});

const sortOrderField = z.coerce
  .number({ message: 'Position must be a whole number' })
  .int('Position must be a whole number')
  .min(0, 'Position must be 0 or more')
  .max(9999, 'Position must be at most 9999')
  .optional();

export const bookOptionIdParamsSchema = z.object({
  id: objectId('Invalid id'),
});

export const listPublicBookOptionsQuerySchema = z.object({
  lang: z.enum(TRANSLATION_LANGUAGES, { message: 'Invalid translation language' }).default('en'),
});

export const createBookOptionBodySchema = z.object({
  kind: z.enum(BOOK_OPTION_KINDS, { message: 'Choose genre or language' }),
  slug: z
    .string({ message: 'Web address is required' })
    .trim()
    .toLowerCase()
    .min(1, 'Web address is required')
    .max(
      BOOK_OPTION_SLUG_MAX_LENGTH,
      `Web address must be at most ${BOOK_OPTION_SLUG_MAX_LENGTH} characters`
    )
    .regex(
      BOOK_OPTION_SLUG_PATTERN,
      'Web address may only contain lowercase letters, numbers, and single hyphens'
    ),
  name: nameField,
  isActive: booleanFromString('isActive must be a boolean').optional(),
  sortOrder: sortOrderField,
});

// The kind and web address are fixed once created: books store the address.
export const updateBookOptionBodySchema = z.object({
  name: nameField,
  isActive: booleanFromString('isActive must be a boolean').optional(),
  sortOrder: sortOrderField,
});

export type ListPublicBookOptionsQuery = z.infer<typeof listPublicBookOptionsQuerySchema>;
export type CreateBookOptionInput = z.infer<typeof createBookOptionBodySchema>;
export type UpdateBookOptionInput = z.infer<typeof updateBookOptionBodySchema>;
