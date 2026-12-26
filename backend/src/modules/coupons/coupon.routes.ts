import express, { type Request, type Response, type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import requireSuperAdmin from '../../common/middleware/requireSuperAdmin.js';
import validate from '../../common/middleware/validate.js';
import * as couponService from './coupon.service.js';
import {
  couponIdParamsSchema,
  upsertCouponBodySchema,
  type UpsertCouponInput,
} from './coupon.validators.js';

export const createAdminCouponRouter = (): Router => {
  const router = express.Router();
  const byId = { params: couponIdParamsSchema };

  router.get(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await couponService.listCoupons());
    })
  );
  router.post(
    '/',
    requireSuperAdmin,
    validate({ body: upsertCouponBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.status(201).json(await couponService.createCoupon(req.body as UpsertCouponInput));
    })
  );
  router.put(
    '/:id',
    requireSuperAdmin,
    validate({ ...byId, body: upsertCouponBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await couponService.updateCoupon(req.params.id as string, req.body as UpsertCouponInput)
      );
    })
  );
  router.delete(
    '/:id',
    requireSuperAdmin,
    validate(byId),
    asyncHandler(async (req: Request, res: Response) => {
      await couponService.deleteCoupon(req.params.id as string);
      res.json({ message: 'Coupon deleted' });
    })
  );

  return router;
};
