import express, { type Request, type Response, type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import requireSuperAdmin from '../../common/middleware/requireSuperAdmin.js';
import * as settingsService from './settings.service.js';
import { updateSettingsBodySchema, type UpdateSettingsInput } from './settings.validators.js';
import { getPublicWelcomeOffer } from '../coupons/welcomeOffer.js';

export const createPublicSettingsRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
      const [settings, welcomeOffer] = await Promise.all([
        settingsService.getPublicSettings(),
        // The first-visit offer's terms, or null while there's none on.
        getPublicWelcomeOffer(),
      ]);
      res.json({ ...settings, welcomeOffer });
    })
  );
  return router;
};

export const createAdminSettingsRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await settingsService.getSettings());
    })
  );
  // Delivery rates change what customers are charged, so only super admins
  // may edit them.
  router.put(
    '/',
    requireSuperAdmin,
    validate({ body: updateSettingsBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await settingsService.updateSettings(req.body as UpdateSettingsInput));
    })
  );
  return router;
};
