import { createSharedRateLimiter, skipInTests } from '../../common/rateLimit/createRateLimiter.js';
import express, { type Request, type Response, type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import { authenticateCustomer } from '../../common/middleware/authenticateCustomer.js';
import * as reviewService from './review.service.js';
import {
  itemRefQuerySchema,
  listAdminReviewsQuerySchema,
  listItemReviewsQuerySchema,
  reviewIdParamsSchema,
  moderateReviewBodySchema,
  upsertReviewBodySchema,
  type ItemRefQuery,
  type ListAdminReviewsQuery,
  type ListItemReviewsQuery,
  type ModerateReviewInput,
  type UpsertReviewInput,
} from './review.validators.js';

// Counted in MongoDB, so the limit holds across every Lambda container.
const writeLimiter = createSharedRateLimiter('review-write', {
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skip: skipInTests,
  message: { message: 'Too many requests. Please try again later.' },
});

export const createPublicReviewRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/',
    validate({ query: listItemReviewsQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await reviewService.listItemReviews(req.query as unknown as ListItemReviewsQuery));
    })
  );
  return router;
};

export const createCustomerReviewRouter = (): Router => {
  const router = express.Router();
  router.use(asyncHandler(authenticateCustomer));
  const customerId = (req: Request) => req.customer!.id;

  router.get(
    '/mine',
    validate({ query: itemRefQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await reviewService.getMyReviewStatus(customerId(req), req.query as unknown as ItemRefQuery)
      );
    })
  );
  router.put(
    '/',
    writeLimiter,
    validate({ body: upsertReviewBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await reviewService.upsertMyReview(customerId(req), req.body as UpsertReviewInput));
    })
  );
  router.delete(
    '/:id',
    validate({ params: reviewIdParamsSchema }),
    asyncHandler(async (req: Request, res: Response) => {
      await reviewService.deleteMyReview(customerId(req), req.params.id as string);
      res.json({ message: 'Review deleted' });
    })
  );
  return router;
};

export const createAdminReviewRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/',
    validate({ query: listAdminReviewsQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await reviewService.listAdminReviews(req.query as unknown as ListAdminReviewsQuery));
    })
  );
  router.patch(
    '/:id',
    validate({ params: reviewIdParamsSchema, body: moderateReviewBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await reviewService.moderateReview(req.params.id as string, req.body as ModerateReviewInput)
      );
    })
  );
  router.delete(
    '/:id',
    validate({ params: reviewIdParamsSchema }),
    asyncHandler(async (req: Request, res: Response) => {
      await reviewService.deleteReview(req.params.id as string);
      res.json({ message: 'Review deleted' });
    })
  );
  return router;
};
