import asyncHandler from './common/utils/asyncHandler.js';
import express, { type Express, type Router } from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cors from 'cors';
import * as Sentry from '@sentry/node';
import env from './config/env.js';
import createCorsOptions from './config/cors.js';
import httpLogger from './common/middleware/httpLogger.js';
import { requestIdMiddleware } from './common/utils/requestContext.js';
import authenticateAdmin from './common/middleware/authenticateAdmin.js';
import requireSuperAdmin from './common/middleware/requireSuperAdmin.js';
import maskGiftCardCodes from './common/middleware/maskGiftCardCodes.js';
import errorHandler from './common/middleware/errorHandler.js';
import notFound from './common/middleware/notFound.js';
import authRouter from './modules/admin-auth/auth.routes.js';
import { createAdminBookRouter, createPublicBookRouter } from './modules/books/book.routes.js';
import {
  createAdminBookOptionRouter,
  createPublicBookOptionRouter,
} from './modules/book-options/bookOption.routes.js';
import {
  createAdminProductRouter,
  createPublicProductRouter,
} from './modules/products/product.routes.js';
import {
  createAdminCategoryRouter,
  createPublicCategoryRouter,
} from './modules/categories/category.routes.js';
import { createAdminManagementRouter } from './modules/admins/admin.routes.js';
import { createAdminOrderRouter, createPublicOrderRouter } from './modules/orders/order.routes.js';
import { createPublicInstagramRouter } from './modules/instagram/instagram.routes.js';
import { createAdminInventoryRouter } from './modules/inventory/inventory.routes.js';
import {
  createAdminSettingsRouter,
  createPublicSettingsRouter,
} from './modules/settings/settings.routes.js';
import { createAdminDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { createCustomerRouter } from './modules/customers/customer.routes.js';
import { createAdminCustomerRouter } from './modules/customers/customer.admin.js';
import { createPublicSeoRouter } from './modules/seo/seo.routes.js';
import { recordAdminActivity } from './modules/activity/activity.middleware.js';
import { createAdminActivityRouter } from './modules/activity/activity.routes.js';
import { createAdminReportsRouter } from './modules/reports/reports.routes.js';
import {
  createAdminGiftCardRouter,
  createPublicGiftCardRouter,
} from './modules/gift-cards/giftCard.routes.js';
import { razorpayWebhook } from './modules/payments/razorpay.webhook.js';
import { createPublicCatalogRouter } from './modules/catalog/catalog.routes.js';
import { createPublicCurrencyRouter } from './modules/currency/currency.routes.js';
import {
  createAdminNewsletterRouter,
  createPublicNewsletterRouter,
} from './modules/newsletter/newsletter.routes.js';
import { createAdminCouponRouter } from './modules/coupons/coupon.routes.js';
import { createPublicStockAlertRouter } from './modules/stock-alerts/stockAlert.routes.js';
import {
  createAdminReviewRouter,
  createCustomerReviewRouter,
  createPublicReviewRouter,
} from './modules/reviews/review.routes.js';
import {
  createAdminGalleryRouter,
  createPublicGalleryRouter,
} from './modules/gallery/gallery.routes.js';
import {
  createAdminTestimonialRouter,
  createPublicTestimonialRouter,
} from './modules/testimonials/testimonial.routes.js';
import {
  createAdminGatheringRouter,
  createPublicGatheringRouter,
} from './modules/gatherings/gathering.routes.js';

const createApp = (): Express => {
  const app = express();

  // 0 keeps Express's default (trust nothing, use the socket address).
  app.set('trust proxy', env.trustProxy || false);

  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(cors(createCorsOptions()));
  app.use(compression());

  if (env.nodeEnv !== 'test') {
    app.use(httpLogger);
  }

  // Razorpay webhooks are signed over the raw body, so they're read before
  // the JSON parser turns it into an object.
  for (const prefix of ['/api', '/api/v1']) {
    app.post(
      `${prefix}/payments/razorpay/webhook`,
      express.raw({ type: 'application/json', limit: '1mb' }),
      asyncHandler(razorpayWebhook)
    );
  }
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  const registerApiRoutes = (router: Router): void => {
    router.use('/books', createPublicBookRouter());
    router.use('/book-options', createPublicBookOptionRouter());
    router.use('/products', createPublicProductRouter());
    router.use('/categories', createPublicCategoryRouter());
    router.use('/orders', createPublicOrderRouter());
    router.use('/instagram', createPublicInstagramRouter());
    router.use('/settings', createPublicSettingsRouter());
    // Before /customer, whose signed-in section would otherwise claim the path.
    router.use('/customer/reviews', createCustomerReviewRouter());
    router.use('/customer', createCustomerRouter());
    router.use('/gallery', createPublicGalleryRouter());
    router.use('/testimonials', createPublicTestimonialRouter());
    router.use('/gatherings', createPublicGatheringRouter());
    router.use('/seo', createPublicSeoRouter());
    router.use('/catalog', createPublicCatalogRouter());
    router.use('/currency', createPublicCurrencyRouter());
    router.use('/stock-alerts', createPublicStockAlertRouter());
    router.use('/newsletter', createPublicNewsletterRouter());
    router.use('/reviews', createPublicReviewRouter());
    router.use('/gift-cards', createPublicGiftCardRouter());
    router.use('/admin/auth', authRouter);
    // Every admin change is written to the activity log (reads and sign-in aren't).
    router.use('/admin', asyncHandler(recordAdminActivity));
    // Only super admins see whole gift card codes.
    router.use('/admin', maskGiftCardCodes);
    router.use('/admin/books', authenticateAdmin, createAdminBookRouter());
    // Genres and languages: reads for any admin, changes for super admins.
    router.use('/admin/book-options', authenticateAdmin, createAdminBookOptionRouter());
    router.use('/admin/products', authenticateAdmin, createAdminProductRouter());
    // Category reads are open to any admin; mutations are guarded per-route
    // with requireSuperAdmin inside the router.
    router.use('/admin/categories', authenticateAdmin, createAdminCategoryRouter());
    router.use(
      '/admin/admins',
      authenticateAdmin,
      requireSuperAdmin,
      createAdminManagementRouter()
    );
    router.use('/admin/orders', authenticateAdmin, createAdminOrderRouter());
    router.use('/admin/inventory', authenticateAdmin, createAdminInventoryRouter());
    // Reading settings is open to any admin; saving is super-admin only
    // (guarded inside the router).
    router.use('/admin/settings', authenticateAdmin, createAdminSettingsRouter());
    router.use('/admin/dashboard', authenticateAdmin, createAdminDashboardRouter());
    router.use('/admin/customers', authenticateAdmin, createAdminCustomerRouter());
    router.use('/admin/coupons', authenticateAdmin, createAdminCouponRouter());
    router.use('/admin/reviews', authenticateAdmin, createAdminReviewRouter());
    router.use('/admin/newsletter', authenticateAdmin, createAdminNewsletterRouter());
    router.use('/admin/gallery', authenticateAdmin, createAdminGalleryRouter());
    router.use('/admin/testimonials', authenticateAdmin, createAdminTestimonialRouter());
    router.use('/admin/gatherings', authenticateAdmin, createAdminGatheringRouter());
    router.use('/admin/activity', authenticateAdmin, createAdminActivityRouter());
    router.use('/admin/reports', authenticateAdmin, createAdminReportsRouter());
    router.use('/admin/gift-cards', authenticateAdmin, createAdminGiftCardRouter());

    // API_DOCS=false (the prod Lambda stack) leaves these out entirely.
    if (env.apiDocs) {
      // Swagger UI and the spec load with the first docs request.
      let docs: Promise<object> | undefined;
      let docsUi: Promise<Router> | undefined;
      const loadDocs = () =>
        (docs ??= import('./docs/openapi.js').then(({ default: document }) => document));
      const loadDocsUi = () =>
        (docsUi ??= Promise.all([import('swagger-ui-express'), loadDocs()]).then(
          ([{ default: swaggerUi }, document]) =>
            express.Router().use(swaggerUi.serve, swaggerUi.setup(document))
        ));
      router.get(
        '/docs.json',
        asyncHandler(async (req, res) => {
          res.json(await loadDocs());
        })
      );
      router.use(
        '/docs',
        asyncHandler(async (req, res, next) => {
          (await loadDocsUi())(req, res, next);
        })
      );
    }
  };

  const api = express.Router();
  const apiV1 = express.Router();

  registerApiRoutes(api);
  registerApiRoutes(apiV1);

  app.use('/api', api);
  app.use('/api/v1', apiV1);

  app.use(notFound);

  if (env.sentryDsn) {
    Sentry.setupExpressErrorHandler(app);
  }

  app.use(errorHandler);

  return app;
};

export default createApp;
