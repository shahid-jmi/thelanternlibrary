import { createSharedRateLimiter, skipInTests } from '../../common/rateLimit/createRateLimiter.js';
import express, { type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import {
  gatheringIdParamsSchema,
  langQuerySchema,
  registerBodySchema,
  registrationParamsSchema,
  setLiveBodySchema,
  upsertGatheringBodySchema,
} from './gathering.validators.js';
import {
  createGathering,
  deleteGathering,
  deleteRegistration,
  getLiveGathering,
  listAdminGatherings,
  listRegistrations,
  register,
  setLive,
  updateGathering,
} from './gathering.controller.js';

// Plenty for a family booking a couple of times, tight enough to stop a
// script filling the guest list.
// Counted in MongoDB, so the limit holds across every Lambda container.
const registerRateLimiter = createSharedRateLimiter('gathering-register', {
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skip: skipInTests,
  message: { message: 'Too many registrations from this connection. Please try again later.' },
});

export const createPublicGatheringRouter = (): Router => {
  const router = express.Router();
  router.get('/live', validate({ query: langQuerySchema }), asyncHandler(getLiveGathering));
  router.post(
    '/:id/registrations',
    registerRateLimiter,
    validate({ params: gatheringIdParamsSchema, body: registerBodySchema }),
    asyncHandler(register)
  );
  return router;
};

export const createAdminGatheringRouter = (): Router => {
  const router = express.Router();
  router.get('/', asyncHandler(listAdminGatherings));
  router.post('/', validate({ body: upsertGatheringBodySchema }), asyncHandler(createGathering));
  router.put(
    '/:id',
    validate({ params: gatheringIdParamsSchema, body: upsertGatheringBodySchema }),
    asyncHandler(updateGathering)
  );
  router.patch(
    '/:id/live',
    validate({ params: gatheringIdParamsSchema, body: setLiveBodySchema }),
    asyncHandler(setLive)
  );
  router.delete(
    '/:id',
    validate({ params: gatheringIdParamsSchema }),
    asyncHandler(deleteGathering)
  );
  router.get(
    '/:id/registrations',
    validate({ params: gatheringIdParamsSchema }),
    asyncHandler(listRegistrations)
  );
  router.delete(
    '/:id/registrations/:registrationId',
    validate({ params: registrationParamsSchema }),
    asyncHandler(deleteRegistration)
  );
  return router;
};
