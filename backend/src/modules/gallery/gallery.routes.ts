import express, { type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import uploadCoverImage from '../../common/middleware/uploadCoverImage.js';
import parseJsonFormFields from '../../common/middleware/parseJsonFormFields.js';
import {
  galleryPhotoIdParamsSchema,
  listPublicGalleryQuerySchema,
  upsertGalleryPhotoBodySchema,
} from './gallery.validators.js';
import {
  createPhoto,
  deletePhoto,
  listAdminPhotos,
  listPublicPhotos,
  updatePhoto,
} from './gallery.controller.js';

export const createPublicGalleryRouter = (): Router => {
  const router = express.Router();

  router.get(
    '/',
    validate({ query: listPublicGalleryQuerySchema }),
    asyncHandler(listPublicPhotos)
  );

  return router;
};

export const createAdminGalleryRouter = (): Router => {
  const router = express.Router();

  router.get('/', asyncHandler(listAdminPhotos));
  router.post(
    '/',
    uploadCoverImage,
    parseJsonFormFields(['caption']),
    validate({ body: upsertGalleryPhotoBodySchema }),
    asyncHandler(createPhoto)
  );
  router.put(
    '/:id',
    uploadCoverImage,
    parseJsonFormFields(['caption']),
    validate({ params: galleryPhotoIdParamsSchema, body: upsertGalleryPhotoBodySchema }),
    asyncHandler(updatePhoto)
  );
  router.delete(
    '/:id',
    validate({ params: galleryPhotoIdParamsSchema }),
    asyncHandler(deletePhoto)
  );

  return router;
};
