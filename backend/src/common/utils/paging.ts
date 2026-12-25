import type { FilterQuery, Model, SortOrder } from 'mongoose';

/** A 1-based page of a list, as the list endpoints' `page` / `pageSize` give it. */
export interface PageRequest {
  page: number;
  pageSize: number;
}

/** The skip/limit for one page. */
export const pageWindow = ({ page, pageSize }: PageRequest): { skip: number; limit: number } => ({
  skip: (page - 1) * pageSize,
  limit: pageSize,
});

/**
 * One page of plain (lean) documents matching `filter`, in `sort` order, and
 * how many match in all. Both queries run at once.
 */
export const findPage = async <TLean, TAttrs>(
  model: Model<TAttrs>,
  filter: FilterQuery<TAttrs>,
  sort: Record<string, SortOrder>,
  request: PageRequest
): Promise<{ items: TLean[]; total: number }> => {
  const { skip, limit } = pageWindow(request);
  const [items, total] = await Promise.all([
    model.find(filter).sort(sort).skip(skip).limit(limit).lean<TLean[]>().exec(),
    model.countDocuments(filter).exec(),
  ]);
  return { items, total };
};
