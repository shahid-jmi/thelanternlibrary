import express, { type Request, type Response, type Router } from 'express';
import * as orderService from './order.service.js';
import rateLimit from 'express-rate-limit';
import { createSharedRateLimiter } from '../../common/rateLimit/createRateLimiter.js';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import env from '../../config/env.js';
import { optionalCustomer } from '../../common/middleware/authenticateCustomer.js';
import {
  addOrderNoteBodySchema,
  createOrderBodySchema,
  listAdminOrdersQuerySchema,
  orderIdParamsSchema,
  orderTokenQuerySchema,
  optionalTokenQuerySchema,
  paymentProofBodySchema,
  cancelMyOrderBodySchema,
  requestReturnBodySchema,
  type CancelMyOrderInput,
  type OrderTokenQuery,
  type RequestReturnInput,
  quoteOrderBodySchema,
  resolveAttentionBodySchema,
  resolveReturnBodySchema,
  updateDeliveryChargeBodySchema,
  updateOrderStatusBodySchema,
  updatePaymentBodySchema,
} from './order.validators.js';
import {
  addInternalNote,
  createOrder,
  getAdminOrder,
  getOrderViewCounts,
  getOrderWithToken,
  getReceipt,
  listAdminOrders,
  quoteOrder,
  resolveAttention,
  resolveReturn,
  updateDeliveryCharge,
  updateOrderStatus,
  updatePayment,
} from './order.controller.js';

// Enough for a real customer (a few retries, a second order), tight enough to
// stop a script flooding the orders list with fake orders.
// Counted in MongoDB, so the limit holds across every server/Lambda container.
const createOrderRateLimiter = createSharedRateLimiter('order-create', {
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skip: () => env.nodeEnv === 'test',
  message: { message: 'Too many orders from this connection. Please try again later.' },
});

// The cart asks for a fresh quote whenever it changes.
const quoteRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: { message: 'Too many requests. Please try again later.' },
});

// Guests open their order from a private link; this stops anyone guessing
// tokens at speed.
const orderLinkRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: { message: 'Too many requests. Please try again later.' },
});

export const createPublicOrderRouter = (): Router => {
  const router = express.Router();
  router.post(
    '/',
    createOrderRateLimiter,
    asyncHandler(optionalCustomer),
    validate({ body: createOrderBodySchema }),
    asyncHandler(createOrder)
  );
  router.post(
    '/quote',
    quoteRateLimiter,
    validate({ body: quoteOrderBodySchema }),
    asyncHandler(quoteOrder)
  );
  router.get(
    '/:id',
    orderLinkRateLimiter,
    validate({ params: orderIdParamsSchema, query: orderTokenQuerySchema }),
    asyncHandler(getOrderWithToken)
  );
  router.post(
    '/:id/cancel',
    orderLinkRateLimiter,
    validate({
      params: orderIdParamsSchema,
      query: orderTokenQuerySchema,
      body: cancelMyOrderBodySchema,
    }),
    asyncHandler(async (req: Request, res: Response) => {
      const { token } = req.query as unknown as OrderTokenQuery;
      res.json(
        await orderService.cancelGuestOrder(
          req.params.id as string,
          token,
          req.body as CancelMyOrderInput
        )
      );
    })
  );
  router.post(
    '/:id/return',
    orderLinkRateLimiter,
    validate({
      params: orderIdParamsSchema,
      query: orderTokenQuerySchema,
      body: requestReturnBodySchema,
    }),
    asyncHandler(async (req: Request, res: Response) => {
      const { token } = req.query as unknown as OrderTokenQuery;
      res.json(
        await orderService.requestGuestReturn(
          req.params.id as string,
          token,
          req.body as RequestReturnInput
        )
      );
    })
  );
  // Paying on the site: reopen the payment, and confirm it once Razorpay says paid.
  router.get(
    '/:id/payment',
    orderLinkRateLimiter,
    asyncHandler(optionalCustomer),
    validate({ params: orderIdParamsSchema, query: optionalTokenQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { token } = req.query as { token?: string };
      res.json(
        await orderService.getPaymentSession(req.params.id as string, {
          customerId: req.customer?.id ?? null,
          token: token ?? null,
        })
      );
    })
  );
  router.post(
    '/:id/payment/confirm',
    orderLinkRateLimiter,
    asyncHandler(optionalCustomer),
    validate({
      params: orderIdParamsSchema,
      query: optionalTokenQuerySchema,
      body: paymentProofBodySchema,
    }),
    asyncHandler(async (req: Request, res: Response) => {
      const { token } = req.query as { token?: string };
      res.json(
        await orderService.confirmOnlinePayment(
          req.params.id as string,
          { customerId: req.customer?.id ?? null, token: token ?? null },
          req.body as orderService.PaymentProof
        )
      );
    })
  );
  router.get(
    '/:id/receipt',
    orderLinkRateLimiter,
    validate({ params: orderIdParamsSchema, query: orderTokenQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { token } = req.query as unknown as OrderTokenQuery;
      const { order, pdf } = await orderService.getGuestReceiptPdf(req.params.id as string, token);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="receipt-${order.orderNumber}.pdf"`
      );
      res.send(pdf);
    })
  );
  return router;
};

export const createAdminOrderRouter = (): Router => {
  const router = express.Router();
  const byId = { params: orderIdParamsSchema };

  router.get('/', validate({ query: listAdminOrdersQuerySchema }), asyncHandler(listAdminOrders));
  router.get('/counts', asyncHandler(getOrderViewCounts));
  router.get('/:id', validate(byId), asyncHandler(getAdminOrder));
  router.patch(
    '/:id/status',
    validate({ ...byId, body: updateOrderStatusBodySchema }),
    asyncHandler(updateOrderStatus)
  );
  router.patch(
    '/:id/payment',
    validate({ ...byId, body: updatePaymentBodySchema }),
    asyncHandler(updatePayment)
  );
  router.patch(
    '/:id/delivery-charge',
    validate({ ...byId, body: updateDeliveryChargeBodySchema }),
    asyncHandler(updateDeliveryCharge)
  );
  router.post(
    '/:id/notes',
    validate({ ...byId, body: addOrderNoteBodySchema }),
    asyncHandler(addInternalNote)
  );
  router.post(
    '/:id/resolve',
    validate({ ...byId, body: resolveAttentionBodySchema }),
    asyncHandler(resolveAttention)
  );
  router.post(
    '/:id/return',
    validate({ ...byId, body: resolveReturnBodySchema }),
    asyncHandler(resolveReturn)
  );
  router.get('/:id/receipt', validate(byId), asyncHandler(getReceipt));
  return router;
};
