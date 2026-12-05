import { z } from 'zod';
import { objectId } from '../../common/validation/objectId.js';
import { booleanFromString } from '../../common/validation/booleanFromString.js';
import { ITEM_TYPES } from '../../common/constants/catalog.js';

export const REVIEW_BODY_MAX_LENGTH = 1000;

const itemRefFields = {
  itemType: z.enum(ITEM_TYPES, { message: 'Item type must be "book" or "product"' }),
  itemId: objectId('Invalid item id'),
};

const page = z.coerce.number().int().min(1, 'page must be at least 1').default(1);

export const listItemReviewsQuerySchema = z.object({
  ...itemRefFields,
  page,
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const itemRefQuerySchema = z.object(itemRefFields);

export const upsertReviewBodySchema = z.object({
  ...itemRefFields,
  rating: z.coerce
    .number({ message: 'Choose a rating' })
    .int('Choose a rating from 1 to 5')
    .min(1, 'Choose a rating from 1 to 5')
    .max(5, 'Choose a rating from 1 to 5'),
  body: z
    .string()
    .trim()
    .max(REVIEW_BODY_MAX_LENGTH, `Keep it under ${REVIEW_BODY_MAX_LENGTH} characters`)
    .default(''),
});

export const reviewIdParamsSchema = z.object({ id: objectId('Invalid review id') });

export const listAdminReviewsQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'visible', 'hidden']).default('all'),
  page,
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const moderateReviewBodySchema = z
  .object({
    isHidden: booleanFromString('isHidden must be true or false').optional(),
    isApproved: booleanFromString('isApproved must be true or false').optional(),
  })
  .refine((value) => value.isHidden !== undefined || value.isApproved !== undefined, {
    message: 'Send isHidden or isApproved',
  });

export type ModerateReviewInput = z.infer<typeof moderateReviewBodySchema>;

export type ListItemReviewsQuery = z.infer<typeof listItemReviewsQuerySchema>;
export type ItemRefQuery = z.infer<typeof itemRefQuerySchema>;
export type UpsertReviewInput = z.infer<typeof upsertReviewBodySchema>;
export type ListAdminReviewsQuery = z.infer<typeof listAdminReviewsQuerySchema>;
