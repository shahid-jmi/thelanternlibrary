import express, { type Request, type Response, type Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import { objectId } from '../../common/validation/objectId.js';
import { actorOf } from '../../common/utils/actor.js';
import * as giftCardService from './giftCard.service.js';

const issueBodySchema = z.object({
  value: z.coerce
    .number({ message: 'Enter the gift card value' })
    .int('Use whole rupees')
    .min(100, 'At least ₹100')
    .max(50_000, 'At most ₹50,000'),
  recipientName: z.string().trim().max(120).default(''),
  recipientEmail: z
    .union([z.literal(''), z.null(), z.string().trim().toLowerCase().email('Enter a valid email')])
    .transform((value) => value || null)
    .default(null),
  senderName: z.string().trim().max(120).default(''),
  message: z.string().trim().max(300, 'Keep the message under 300 characters').default(''),
  expiresAt: z
    .union([z.literal(''), z.null(), z.coerce.date()])
    .transform((value) => value || null)
    .default(null)
    .refine((value) => !value || value.getTime() >= Date.now() + 364 * 24 * 60 * 60 * 1000, {
      message: 'A gift card must be valid for at least a year',
    }),
  sendEmail: z.boolean().default(true),
});
const byId = { params: z.object({ id: objectId('Invalid gift card id') }) };

export const createAdminGiftCardRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await giftCardService.listGiftCards());
    })
  );
  router.post(
    '/',
    validate({ body: issueBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res
        .status(201)
        .json(
          await giftCardService.issueGiftCard(
            req.body as z.infer<typeof issueBodySchema>,
            actorOf(req).email
          )
        );
    })
  );
  router.patch(
    '/:id',
    validate({ ...byId, body: z.object({ isActive: z.boolean() }) }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await giftCardService.setGiftCardActive(
          req.params.id as string,
          (req.body as { isActive: boolean }).isActive
        )
      );
    })
  );
  router.post(
    '/:id/resend',
    validate(byId),
    asyncHandler(async (req: Request, res: Response) => {
      await giftCardService.resendGiftCardEmail(req.params.id as string);
      res.json({ message: 'Gift card email sent' });
    })
  );
  return router;
};
