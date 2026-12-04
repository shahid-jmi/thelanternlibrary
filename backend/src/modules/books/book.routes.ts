import express, { type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import uploadItemImages from '../../common/middleware/uploadItemImages.js';
import parseJsonFormFields from '../../common/middleware/parseJsonFormFields.js';
import {
  bookIdParamsSchema,
  bookKeyParamsSchema,
  getPublicBookQuerySchema,
  listPublicBooksQuerySchema,
  updateAvailabilityBodySchema,
  updateFeaturedBodySchema,
  upsertBookBodySchema,
} from './book.validators.js';
import {
  createBook,
  deleteBook,
  getPublicBookById,
  listAdminBooks,
  listPublicBooks,
  listRelatedBooks,
  updateAvailability,
  updateBook,
  updateFeatured,
} from './book.controller.js';

export const createPublicBookRouter = (): Router => {
  const router = express.Router();

  router.get('/', validate({ query: listPublicBooksQuerySchema }), asyncHandler(listPublicBooks));
  router.get(
    '/:id',
    validate({ params: bookKeyParamsSchema, query: getPublicBookQuerySchema }),
    asyncHandler(getPublicBookById)
  );
  router.get(
    '/:id/related',
    validate({ params: bookKeyParamsSchema, query: getPublicBookQuerySchema }),
    asyncHandler(listRelatedBooks)
  );

  return router;
};

export const createAdminBookRouter = (): Router => {
  const router = express.Router();

  router.get('/', asyncHandler(listAdminBooks));
  router.post(
    '/',
    uploadItemImages,
    parseJsonFormFields(['title', 'description', 'imageOrder']),
    validate({ body: upsertBookBodySchema }),
    asyncHandler(createBook)
  );
  router.put(
    '/:id',
    uploadItemImages,
    parseJsonFormFields(['title', 'description', 'imageOrder']),
    validate({ params: bookIdParamsSchema, body: upsertBookBodySchema }),
    asyncHandler(updateBook)
  );
  router.delete('/:id', validate({ params: bookIdParamsSchema }), asyncHandler(deleteBook));
  router.patch(
    '/:id/availability',
    validate({ params: bookIdParamsSchema, body: updateAvailabilityBodySchema }),
    asyncHandler(updateAvailability)
  );
  router.patch(
    '/:id/featured',
    validate({ params: bookIdParamsSchema, body: updateFeaturedBodySchema }),
    asyncHandler(updateFeatured)
  );

  return router;
};
