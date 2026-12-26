import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Book from '../modules/books/book.model.js';
import Product from '../modules/products/product.model.js';
import Order from '../modules/orders/order.model.js';
import { slugLookup } from '../common/utils/slug.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// The busiest lookups must use an index, not scan the whole collection.

type Plan = { stage?: string; indexName?: string; inputStage?: Plan; inputStages?: Plan[] };
const stagesOf = (plan: Plan): string[] => [
  `${plan.stage}${plan.indexName ? `(${plan.indexName})` : ''}`,
  ...(plan.inputStage ? stagesOf(plan.inputStage) : []),
  ...(plan.inputStages ?? []).flatMap(stagesOf),
];
const winning = (explained: unknown): string[] => {
  const planner = (explained as { queryPlanner: { winningPlan: Plan & { queryPlan?: Plan } } })
    .queryPlanner;
  return stagesOf(planner.winningPlan.queryPlan ?? planner.winningPlan);
};

beforeAll(async () => {
  await startTestDatabase();
  await Promise.all([Book.init(), Product.init(), Order.init()]);
});

afterAll(async () => {
  await stopTestDatabase();
});

describe('query plans', () => {
  it('finds a book or product by its address with the slug indexes', async () => {
    for (const model of [Book, Product] as const) {
      const plan = winning(
        await (model as typeof Book).find(slugLookup('the-alchemist')).limit(1).explain()
      );
      expect(plan.join(' ')).not.toContain('COLLSCAN');
      expect(plan.some((stage) => stage.includes('slug_1'))).toBe(true);
      expect(plan.some((stage) => stage.includes('oldSlugs_1'))).toBe(true);
    }
  });

  it('finds an order by its Razorpay payment (refund webhook) with an index', async () => {
    const plan = winning(
      await Order.find({ 'gateway.paymentId': { $eq: 'pay_1', $type: 'string' } }).explain()
    );
    expect(plan.join(' ')).toContain('gateway.paymentId_1');
  });

  it('filters orders by date (orders CSV, placed today) with an index', async () => {
    const plan = winning(
      await Order.find({ createdAt: { $gte: new Date('2026-01-01'), $lt: new Date('2027-01-01') } })
        .sort({ createdAt: 1 })
        .explain()
    );
    expect(plan.join(' ')).toContain('createdAt_-1');
  });
});
