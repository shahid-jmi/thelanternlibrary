import { z } from 'zod';
import { objectId } from '../../common/validation/objectId.js';
import { TRANSLATION_LANGUAGES } from '../../common/constants/languages.js';
import {
  TESTIMONIAL_CITY_MAX_LENGTH,
  TESTIMONIAL_NAME_MAX_LENGTH,
  TESTIMONIAL_QUOTE_MAX_LENGTH,
} from './testimonial.constants.js';

export const testimonialIdParamsSchema = z.object({
  id: objectId('Invalid testimonial id'),
});

export const listPublicTestimonialsQuerySchema = z.object({
  lang: z.enum(TRANSLATION_LANGUAGES, { message: 'Invalid translation language' }).default('en'),
});

// English required, Urdu optional — like localizedText(), plus a length cap.
const boundedLocalizedText = (label: string, max: number) =>
  z.object({
    en: z
      .string({ message: `English ${label} is required` })
      .trim()
      .min(1, `English ${label} is required`)
      .max(max, `English ${label} must be at most ${max} characters`),
    ur: z
      .string({ message: `Urdu ${label} must be a string` })
      .trim()
      .max(max, `Urdu ${label} must be at most ${max} characters`)
      .optional(),
  });

export const upsertTestimonialBodySchema = z.object({
  quote: boundedLocalizedText('quote', TESTIMONIAL_QUOTE_MAX_LENGTH),
  name: boundedLocalizedText('name', TESTIMONIAL_NAME_MAX_LENGTH),
  // Leave out to show no city (and to clear it on update).
  city: boundedLocalizedText('city', TESTIMONIAL_CITY_MAX_LENGTH).optional(),
  isPublished: z.boolean({ message: 'isPublished must be true or false' }),
});

export type ListPublicTestimonialsQuery = z.infer<typeof listPublicTestimonialsQuerySchema>;
export type UpsertTestimonialInput = z.infer<typeof upsertTestimonialBodySchema>;
