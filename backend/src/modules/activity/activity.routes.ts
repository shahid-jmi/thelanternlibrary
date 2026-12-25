import express, { type Request, type Response, type Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../common/utils/asyncHandler.js';
import validate from '../../common/middleware/validate.js';
import AdminActivity, { type AdminActivityLean } from './activity.model.js';
import { pageWindow } from '../../common/utils/paging.js';

const listQuerySchema = z.object({
  admin: z.string().trim().toLowerCase().max(254).optional(),
  entityType: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export const createAdminActivityRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/',
    validate({ query: listQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { admin, entityType, page, pageSize } = req.query as unknown as z.infer<
        typeof listQuerySchema
      >;
      const filter: Record<string, unknown> = {};
      if (admin) filter.adminEmail = admin;
      if (entityType) filter.entityType = entityType;
      const [entries, total, admins, entityTypes] = await Promise.all([
        AdminActivity.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip(pageWindow({ page, pageSize }).skip)
          .limit(pageSize)
          .lean<AdminActivityLean[]>()
          .exec(),
        AdminActivity.countDocuments(filter).exec(),
        AdminActivity.distinct('adminEmail').exec(),
        AdminActivity.distinct('entityType').exec(),
      ]);
      res.json({
        entries: entries.map((entry) => ({
          _id: entry._id,
          adminEmail: entry.adminEmail,
          entityType: entry.entityType,
          entityId: entry.entityId,
          entityLabel: entry.entityLabel,
          action: entry.action,
          detail: entry.detail,
          createdAt: entry.createdAt,
        })),
        total,
        page,
        pageSize,
        // For the filters.
        admins: admins.sort(),
        entityTypes: entityTypes.sort(),
      });
    })
  );
  return router;
};
