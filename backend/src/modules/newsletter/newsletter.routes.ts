import { createSharedRateLimiter, skipInTests } from '../../common/rateLimit/createRateLimiter.js';
import express, { type Request, type Response, type Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../common/utils/asyncHandler.js';
import requireSuperAdmin from '../../common/middleware/requireSuperAdmin.js';
import validate from '../../common/middleware/validate.js';
import { optionalCustomer } from '../../common/middleware/authenticateCustomer.js';
import { objectId } from '../../common/validation/objectId.js';
import * as newsletterService from './newsletter.service.js';
import { NEWSLETTER_STATUSES } from './newsletter.model.js';

export const subscribeBodySchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  name: z.string().trim().max(120, 'Name is too long').optional(),
  // Checkout and account opt-ins go through their own routes.
  source: z.literal('footer').default('footer'),
});
const unsubscribeBodySchema = z.object({
  token: z.string().trim().min(10, 'Invalid link').max(200, 'Invalid link'),
});
const listQuerySchema = z.object({
  status: z.enum(['all', ...NEWSLETTER_STATUSES]).default('subscribed'),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

// Enough for a person; stops a script stuffing the list.
// Counted in MongoDB, so the limit holds across every Lambda container.
const subscribeLimiter = createSharedRateLimiter('newsletter', {
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skip: skipInTests,
  message: { message: 'Too many requests. Please try again later.' },
});

export const createPublicNewsletterRouter = (): Router => {
  const router = express.Router();
  router.post(
    '/subscribe',
    subscribeLimiter,
    asyncHandler(optionalCustomer),
    validate({ body: subscribeBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      await newsletterService.assertNewsletterOpen();
      const { email, name, source } = req.body as z.infer<typeof subscribeBodySchema>;
      // The same answer either way, so the form never reveals who is on the list.
      await newsletterService.subscribe({ email, name, source, customerId: req.customer?.id });
      res.json({ message: "You're on the list" });
    })
  );
  router.post(
    '/unsubscribe',
    subscribeLimiter,
    validate({ body: unsubscribeBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      await newsletterService.unsubscribeByToken((req.body as { token: string }).token);
      res.json({ message: "You've been unsubscribed" });
    })
  );
  // The List-Unsubscribe-Post target: the mail app POSTs here itself, with
  // the token in the address (its body is just "List-Unsubscribe=One-Click").
  router.post(
    '/one-click',
    subscribeLimiter,
    validate({ query: unsubscribeBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      await newsletterService.unsubscribeByToken((req.query as { token: string }).token);
      res.json({ message: "You've been unsubscribed" });
    })
  );
  return router;
};

export const createAdminNewsletterRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/',
    validate({ query: listQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await newsletterService.listSubscribers(
          req.query as unknown as z.infer<typeof listQuerySchema>
        )
      );
    })
  );
  router.get(
    '/export.csv',
    requireSuperAdmin,
    asyncHandler(async (req: Request, res: Response) => {
      const day = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="newsletter-${day}.csv"`);
      res.send(await newsletterService.exportSubscribersCsv());
    })
  );
  router.delete(
    '/:id',
    validate({ params: z.object({ id: objectId('Invalid subscriber id') }) }),
    asyncHandler(async (req: Request, res: Response) => {
      await newsletterService.deleteSubscriber(req.params.id as string);
      res.json({ message: 'Subscriber removed' });
    })
  );
  return router;
};
