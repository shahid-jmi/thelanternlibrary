import type { Request, Response } from 'express';
import * as testimonialService from './testimonial.service.js';
import type {
  ListPublicTestimonialsQuery,
  UpsertTestimonialInput,
} from './testimonial.validators.js';

export const listPublicTestimonials = async (req: Request, res: Response): Promise<void> => {
  const { lang } = req.query as unknown as ListPublicTestimonialsQuery;
  res.json(await testimonialService.listPublicTestimonials(lang));
};

export const listAdminTestimonials = async (req: Request, res: Response): Promise<void> => {
  res.json(await testimonialService.listAdminTestimonials());
};

export const createTestimonial = async (req: Request, res: Response): Promise<void> => {
  const testimonial = await testimonialService.createTestimonial(
    req.body as UpsertTestimonialInput
  );
  res.status(201).json(testimonial);
};

export const updateTestimonial = async (req: Request, res: Response): Promise<void> => {
  const testimonial = await testimonialService.updateTestimonial(
    req.params.id as string,
    req.body as UpsertTestimonialInput
  );
  res.json(testimonial);
};

export const deleteTestimonial = async (req: Request, res: Response): Promise<void> => {
  await testimonialService.deleteTestimonial(req.params.id as string);
  res.json({ message: 'Testimonial deleted' });
};
