import express, { type Request, type Response, type Router } from 'express';
import AppError from '../../common/errors/AppError.js';
import { actorOf } from '../../common/utils/actor.js';
import { importBooks } from './book.import.js';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import uploadItemImages from '../../common/middleware/uploadItemImages.js';
import parseJsonFormFields from '../../common/middleware/parseJsonFormFields.js';
import {
  bookIdParamsSchema,
  listAdminBooksQuerySchema,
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
  getAdminBook,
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

  router.get('/', validate({ query: listAdminBooksQuerySchema }), asyncHandler(listAdminBooks));
  router.get('/:id', validate({ params: bookIdParamsSchema }), asyncHandler(getAdminBook));
  // CSV import: the file is sent as text/csv; ?dryRun=true only checks it.
  router.post(
    '/import',
    express.text({ type: ['text/csv', 'text/plain'], limit: '5mb' }),
    asyncHandler(async (req: Request, res: Response) => {
      if (typeof req.body !== 'string' || !req.body.trim()) {
        throw new AppError('Send the CSV file as text/csv', 400);
      }
      res.json(
        await importBooks(req.body, {
          dryRun: req.query.dryRun === 'true',
          actor: actorOf(req),
        })
      );
    })
  );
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
