import { adminListQuerySchema, type AdminListQuery } from '../../common/validation/adminList.js';
import { IDEMPOTENCY_HEADER, readIdempotencyKey } from '../../common/idempotency/idempotency.js';
import { createSharedRateLimiter, skipInTests } from '../../common/rateLimit/createRateLimiter.js';
import express, { type Request, type Response, type Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../common/utils/asyncHandler.js';
import requireSuperAdmin from '../../common/middleware/requireSuperAdmin.js';
import validate from '../../common/middleware/validate.js';
import { objectId } from '../../common/validation/objectId.js';
import { actorOf } from '../../common/utils/actor.js';
import * as giftCardService from './giftCard.service.js';
import * as purchaseService from './giftCardPurchase.service.js';
import { GIFT_CARD_DELIVERY } from './giftCardPurchase.model.js';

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
    validate({ query: adminListQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(await giftCardService.listGiftCards(req.query as unknown as AdminListQuery));
    })
  );
  router.post(
    '/',
    requireSuperAdmin,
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
    requireSuperAdmin,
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
    requireSuperAdmin,
    validate(byId),
    asyncHandler(async (req: Request, res: Response) => {
      await giftCardService.resendGiftCardEmail(req.params.id as string);
      res.json({ message: 'Gift card email sent' });
    })
  );
  return router;
};

// ── Buying on the site ──────────────────────────────────────────────────────

const optionalEmail = z
  .union([z.literal(''), z.null(), z.string().trim().toLowerCase().email('Enter a valid email')])
  .transform((value) => value || null)
  .default(null);

const purchaseBodySchema = z.object({
  amount: z.coerce
    .number({ message: 'Choose an amount' })
    .int('Use whole rupees')
    .min(1, 'Choose an amount'),
  buyerName: z.string().trim().min(1, 'Enter your name').max(120, 'Name is too long'),
  buyerEmail: z.string().trim().toLowerCase().email('Enter a valid email'),
  recipientName: z.string().trim().max(120, 'Name is too long').default(''),
  recipientEmail: optionalEmail,
  deliverTo: z.enum(GIFT_CARD_DELIVERY).default('recipient'),
  message: z.string().trim().max(300, 'Keep the message under 300 characters').default(''),
});

const proofBodySchema = z.object({
  razorpay_order_id: z.string().trim().min(1).max(100),
  razorpay_payment_id: z.string().trim().min(1).max(100),
  razorpay_signature: z.string().trim().min(1).max(200),
});

// A few tries per customer; stops a script opening payment after payment.
// Counted in MongoDB, so the limit holds across every Lambda container.
const purchaseRateLimiter = createSharedRateLimiter('gift-card-purchase', {
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skip: skipInTests,
  message: { message: 'Too many attempts from this connection. Please try again later.' },
});

export const createPublicGiftCardRouter = (): Router => {
  const router = express.Router();
  router.post(
    '/purchases',
    purchaseRateLimiter,
    validate({ body: purchaseBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res
        .status(201)
        .json(
          await purchaseService.startGiftCardPurchase(
            req.body as z.infer<typeof purchaseBodySchema>,
            readIdempotencyKey(req.header(IDEMPOTENCY_HEADER))
          )
        );
    })
  );
  router.post(
    '/purchases/:id/confirm',
    validate({ ...byId, body: proofBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await purchaseService.confirmGiftCardPurchase(
          req.params.id as string,
          req.body as z.infer<typeof proofBodySchema>
        )
      );
    })
  );
  return router;
};
