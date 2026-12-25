import express, { type Request, type Response, type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import { getExchangeRates } from './currency.service.js';

export const createPublicCurrencyRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/rates',
    asyncHandler(async (req: Request, res: Response) => {
      const rates = await getExchangeRates();
      // Rates change daily; browsers can keep them for an hour.
      res.set('Cache-Control', 'public, max-age=3600');
      res.json(rates);
    })
  );
  return router;
};
