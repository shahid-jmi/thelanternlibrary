import { z } from 'zod';
import { booleanFromString } from './booleanFromString.js';
import {
  MAX_PERSONALIZATION_MAX_LENGTH,
  MIN_PERSONALIZATION_MAX_LENGTH,
  PERSONALIZATION_LABEL_MAX,
} from '../constants/personalization.js';

const MAX_LENGTH_MESSAGE = `Character limit must be a whole number from ${MIN_PERSONALIZATION_MAX_LENGTH} to ${MAX_PERSONALIZATION_MAX_LENGTH}`;

// Product form fields (multipart, so values arrive as strings).
export const productPersonalizationFields = {
  personalizationEnabled: booleanFromString('personalizationEnabled must be a boolean').optional(),
  // Blank English label = the default "Your message".
  personalizationLabel: z
    .object({
      en: z.string().trim().max(PERSONALIZATION_LABEL_MAX, 'The label is too long').default(''),
      ur: z.string().trim().max(PERSONALIZATION_LABEL_MAX, 'The label is too long').optional(),
    })
    .nullable()
    .optional()
    .transform((value) =>
      value === undefined
        ? undefined
        : value?.en
          ? { en: value.en, ur: value.ur || undefined }
          : null
    ),
  // Blank = the default limit.
  personalizationMaxLength: z
    .preprocess(
      (value) => (value === '' || value === 'null' ? null : value),
      z.union([
        z.null(),
        z.coerce
          .number({ message: MAX_LENGTH_MESSAGE })
          .int(MAX_LENGTH_MESSAGE)
          .min(MIN_PERSONALIZATION_MAX_LENGTH, MAX_LENGTH_MESSAGE)
          .max(MAX_PERSONALIZATION_MAX_LENGTH, MAX_LENGTH_MESSAGE),
      ])
    )
    .optional(),
};

// The customer's message on a cart or order line. The product's own limit is
// checked when the line is priced.
export const personalizationInput = z
  .string({ message: 'Write your message' })
  .trim()
  .min(1, 'Write your message')
  .max(MAX_PERSONALIZATION_MAX_LENGTH, 'Your message is too long');

// The browser's id for a personalized cart line, so two messages for the same
// product stay two lines (and the quote can say which is which).
export const lineIdInput = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, 'Invalid line id');
