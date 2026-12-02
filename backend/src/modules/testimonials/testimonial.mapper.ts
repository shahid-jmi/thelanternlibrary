import type { Types } from 'mongoose';
import type { LocalizedText } from '../../common/models/localizedText.js';
import type { TranslationLanguage } from '../../common/constants/languages.js';
import { getLocalizedField } from '../../common/utils/localize.js';
import type { TestimonialLean } from './testimonial.model.js';

export interface PublicTestimonialDto {
  _id: Types.ObjectId;
  quote: string;
  name: string;
  city: string | null;
}

export interface AdminTestimonialDto {
  _id: Types.ObjectId;
  quote: LocalizedText;
  name: LocalizedText;
  city: LocalizedText | null;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const toPublicTestimonialDto = (
  testimonial: TestimonialLean,
  lang: TranslationLanguage = 'en'
): PublicTestimonialDto => ({
  _id: testimonial._id,
  quote: getLocalizedField(testimonial.quote, lang),
  name: getLocalizedField(testimonial.name, lang),
  city: testimonial.city ? getLocalizedField(testimonial.city, lang) || null : null,
});

export const toAdminTestimonialDto = (testimonial: TestimonialLean): AdminTestimonialDto => ({
  _id: testimonial._id,
  quote: testimonial.quote,
  name: testimonial.name,
  city: testimonial.city ?? null,
  isPublished: testimonial.isPublished,
  createdAt: testimonial.createdAt,
  updatedAt: testimonial.updatedAt,
});
