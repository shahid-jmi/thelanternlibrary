import express, { type Request, type Response, type Router } from 'express';
import { z } from 'zod';
import asyncHandler from '../../common/utils/asyncHandler.js';
import requireSuperAdmin from '../../common/middleware/requireSuperAdmin.js';
import validate from '../../common/middleware/validate.js';
import { ordersCsv, salesReport, stockCsv } from './reports.service.js';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-01');

const rangeSchema = z
  .object({ from: day, to: day })
  .refine((value) => value.from <= value.to, { message: '"from" must be on or before "to"' })
  .refine(
    (value) => Date.parse(value.to) - Date.parse(value.from) <= 2 * 366 * 24 * 60 * 60 * 1000,
    { message: 'Pick at most two years' }
  );

const salesQuerySchema = z
  .object({ from: day, to: day, groupBy: z.enum(['day', 'month']).default('day') })
  .refine((value) => value.from <= value.to, { message: '"from" must be on or before "to"' });

const sendCsv = (res: Response, name: string, body: string) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  res.send(body);
};

export const createAdminReportsRouter = (): Router => {
  const router = express.Router();
  router.get(
    '/sales',
    validate({ query: salesQuerySchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { from, to, groupBy } = req.query as unknown as z.infer<typeof salesQuerySchema>;
      res.json(await salesReport(from, to, groupBy));
    })
  );
  router.get(
    '/orders.csv',
    requireSuperAdmin,
    validate({ query: rangeSchema }),
    asyncHandler(async (req: Request, res: Response) => {
      const { from, to } = req.query as unknown as z.infer<typeof rangeSchema>;
      sendCsv(res, `orders-${from}-to-${to}.csv`, await ordersCsv(from, to));
    })
  );
  router.get(
    '/stock.csv',
    asyncHandler(async (req: Request, res: Response) => {
      sendCsv(res, `stock-${new Date().toISOString().slice(0, 10)}.csv`, await stockCsv());
    })
  );
  return router;
};
