import express, { type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import {
  listPublicTestimonialsQuerySchema,
  testimonialIdParamsSchema,
  upsertTestimonialBodySchema,
} from './testimonial.validators.js';
import {
  createTestimonial,
  deleteTestimonial,
  listAdminTestimonials,
  listPublicTestimonials,
  updateTestimonial,
} from './testimonial.controller.js';

export const createPublicTestimonialRouter = (): Router => {
  const router = express.Router();

  router.get(
    '/',
    validate({ query: listPublicTestimonialsQuerySchema }),
    asyncHandler(listPublicTestimonials)
  );

  return router;
};

export const createAdminTestimonialRouter = (): Router => {
  const router = express.Router();

  router.get('/', asyncHandler(listAdminTestimonials));
  router.post(
    '/',
    validate({ body: upsertTestimonialBodySchema }),
    asyncHandler(createTestimonial)
  );
  router.put(
    '/:id',
    validate({ params: testimonialIdParamsSchema, body: upsertTestimonialBodySchema }),
    asyncHandler(updateTestimonial)
  );
  router.delete(
    '/:id',
    validate({ params: testimonialIdParamsSchema }),
    asyncHandler(deleteTestimonial)
  );

  return router;
};
