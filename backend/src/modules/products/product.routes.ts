import express, { type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import uploadItemImages from '../../common/middleware/uploadItemImages.js';
import parseJsonFormFields from '../../common/middleware/parseJsonFormFields.js';
import {
  getPublicProductQuerySchema,
  listAdminProductsQuerySchema,
  listPublicProductsQuerySchema,
  productIdParamsSchema,
  productKeyParamsSchema,
  updateAvailabilityBodySchema,
  updateFeaturedBodySchema,
  upsertProductBodySchema,
} from './product.validators.js';
import {
  createProduct,
  deleteProduct,
  getAdminProduct,
  getPublicProductById,
  listAdminProducts,
  listPublicProducts,
  listRelatedProducts,
  updateAvailability,
  updateFeatured,
  updateProduct,
} from './product.controller.js';

export const createPublicProductRouter = (): Router => {
  const router = express.Router();

  router.get(
    '/',
    validate({ query: listPublicProductsQuerySchema }),
    asyncHandler(listPublicProducts)
  );
  router.get(
    '/:id',
    validate({ params: productKeyParamsSchema, query: getPublicProductQuerySchema }),
    asyncHandler(getPublicProductById)
  );
  router.get(
    '/:id/related',
    validate({ params: productKeyParamsSchema, query: getPublicProductQuerySchema }),
    asyncHandler(listRelatedProducts)
  );

  return router;
};

export const createAdminProductRouter = (): Router => {
  const router = express.Router();

  router.get(
    '/',
    validate({ query: listAdminProductsQuerySchema }),
    asyncHandler(listAdminProducts)
  );
  router.get('/:id', validate({ params: productIdParamsSchema }), asyncHandler(getAdminProduct));
  router.post(
    '/',
    uploadItemImages,
    parseJsonFormFields(['name', 'description', 'imageOrder', 'personalizationLabel']),
    validate({ body: upsertProductBodySchema }),
    asyncHandler(createProduct)
  );
  router.put(
    '/:id',
    uploadItemImages,
    parseJsonFormFields(['name', 'description', 'imageOrder', 'personalizationLabel']),
    validate({ params: productIdParamsSchema, body: upsertProductBodySchema }),
    asyncHandler(updateProduct)
  );
  router.delete('/:id', validate({ params: productIdParamsSchema }), asyncHandler(deleteProduct));
  router.patch(
    '/:id/availability',
    validate({ params: productIdParamsSchema, body: updateAvailabilityBodySchema }),
    asyncHandler(updateAvailability)
  );
  router.patch(
    '/:id/featured',
    validate({ params: productIdParamsSchema, body: updateFeaturedBodySchema }),
    asyncHandler(updateFeatured)
  );

  return router;
};
