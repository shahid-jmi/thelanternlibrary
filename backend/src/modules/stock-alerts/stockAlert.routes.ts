import { createSharedRateLimiter, skipInTests } from '../../common/rateLimit/createRateLimiter.js';
import express, { type Request, type Response, type Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import { optionalCustomer } from '../../common/middleware/authenticateCustomer.js';
import { objectId } from '../../common/validation/objectId.js';
import { ITEM_TYPES } from '../../common/constants/catalog.js';
import * as stockAlertService from './stockAlert.service.js';

export const subscribeBodySchema = z.object({
  itemType: z.enum(ITEM_TYPES, { message: 'Item type must be "book" or "product"' }),
  itemId: objectId('Invalid item id'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
});
type SubscribeInput = z.infer<typeof subscribeBodySchema>;

// Enough for a shopper signing up for a few items; stops a script filling
// the table with addresses.
// Counted in MongoDB, so the limit holds across every Lambda container.
const subscribeLimiter = createSharedRateLimiter('stock-alert', {
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skip: skipInTests,
  message: { message: 'Too many requests. Please try again later.' },
});

export const createPublicStockAlertRouter = (): Router => {
  const router = express.Router();
  router.post(
    '/',
    subscribeLimiter,
    asyncHandler(optionalCustomer),
    validate({ body: subscribeBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { itemType, itemId, email } = req.body as SubscribeInput;
      res.json(
        await stockAlertService.subscribe({ itemType, itemId }, email, req.customer?.id ?? null)
      );
    })
  );
  return router;
};
