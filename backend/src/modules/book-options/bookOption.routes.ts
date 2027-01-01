import express, { type Request, type Response, type Router } from 'express';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import requireSuperAdmin from '../../common/middleware/requireSuperAdmin.js';
import * as bookOptionService from './bookOption.service.js';
import {
  bookOptionIdParamsSchema,
  createBookOptionBodySchema,
  listPublicBookOptionsQuerySchema,
  updateBookOptionBodySchema,
  type CreateBookOptionInput,
  type ListPublicBookOptionsQuery,
  type UpdateBookOptionInput,
} from './bookOption.validators.js';

export const createPublicBookOptionRouter = (): Router => {
  const router = express.Router();

  router.get(
    '/',
    validate({ query: listPublicBookOptionsQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { lang } = req.query as unknown as ListPublicBookOptionsQuery;
      res.json(await bookOptionService.listPublicBookOptions(lang));
    })
  );

  return router;
};

export const createAdminBookOptionRouter = (): Router => {
  const router = express.Router();

  // Any admin may read the lists (the book form needs them); only super
  // admins may change them, as with categories.
  router.get(
    '/',
    asyncHandler(async (_req: Request, res: Response) => {
      res.json(await bookOptionService.listAdminBookOptions());
    })
  );
  router.post(
    '/',
    requireSuperAdmin,
    validate({ body: createBookOptionBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res
        .status(201)
        .json(await bookOptionService.createBookOption(req.body as CreateBookOptionInput));
    })
  );
  router.put(
    '/:id',
    requireSuperAdmin,
    validate({ params: bookOptionIdParamsSchema, body: updateBookOptionBodySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      res.json(
        await bookOptionService.updateBookOption(
          req.params.id as string,
          req.body as UpdateBookOptionInput
        )
      );
    })
  );
  router.delete(
    '/:id',
    requireSuperAdmin,
    validate({ params: bookOptionIdParamsSchema }),
    asyncHandler(async (req: Request, res: Response) => {
      await bookOptionService.deleteBookOption(req.params.id as string);
      res.json({ message: 'Deleted' });
    })
  );

  return router;
};
