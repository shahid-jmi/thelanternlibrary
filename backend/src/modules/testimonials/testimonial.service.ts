import NotFoundError from '../../common/errors/NotFoundError.js';
import type { TranslationLanguage } from '../../common/constants/languages.js';
import * as testimonialRepository from './testimonial.repository.js';
import type { TestimonialAttrs } from './testimonial.model.js';
import {
  toAdminTestimonialDto,
  toPublicTestimonialDto,
  type AdminTestimonialDto,
  type PublicTestimonialDto,
} from './testimonial.mapper.js';
import { TESTIMONIALS_PUBLIC_LIMIT } from './testimonial.constants.js';
import type { UpsertTestimonialInput } from './testimonial.validators.js';

// Zod leaves `ur: undefined` on the object; drop it so Mongo doesn't store
// an explicit null-ish key.
const clean = <T extends { en: string; ur?: string }>(text: T) =>
  text.ur ? { en: text.en, ur: text.ur } : { en: text.en };

export const listPublicTestimonials = async (
  lang: TranslationLanguage = 'en'
): Promise<PublicTestimonialDto[]> => {
  const testimonials = await testimonialRepository.findPublished(TESTIMONIALS_PUBLIC_LIMIT);
  return testimonials.map((testimonial) => toPublicTestimonialDto(testimonial, lang));
};

export const listAdminTestimonials = async (): Promise<AdminTestimonialDto[]> => {
  const testimonials = await testimonialRepository.findAll();
  return testimonials.map(toAdminTestimonialDto);
};

export const createTestimonial = async (
  payload: UpsertTestimonialInput
): Promise<AdminTestimonialDto> => {
  const created = await testimonialRepository.create({
    quote: clean(payload.quote),
    name: clean(payload.name),
    ...(payload.city ? { city: clean(payload.city) } : {}),
    isPublished: payload.isPublished,
  });
  return toAdminTestimonialDto(created);
};

export const updateTestimonial = async (
  id: string,
  payload: UpsertTestimonialInput
): Promise<AdminTestimonialDto> => {
  const update: Partial<TestimonialAttrs> = {
    quote: clean(payload.quote),
    name: clean(payload.name),
    isPublished: payload.isPublished,
  };
  const unset: (keyof TestimonialAttrs)[] = [];

  if (payload.city) {
    update.city = clean(payload.city);
  } else {
    unset.push('city');
  }

  const updated = await testimonialRepository.updateById(id, update, unset);

  if (!updated) {
    throw new NotFoundError('Testimonial not found');
  }

  return toAdminTestimonialDto(updated);
};

export const deleteTestimonial = async (id: string): Promise<void> => {
  const deleted = await testimonialRepository.deleteById(id);

  if (!deleted) {
    throw new NotFoundError('Testimonial not found');
  }
};
