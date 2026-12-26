import type { FilterQuery } from 'mongoose';
import Book, { type BookAttrs, type BookLean } from './book.model.js';
import { slugLookup } from '../../common/utils/slug.js';
import { catalogSortSpec, type CatalogSort } from '../../common/constants/catalog.js';
import { catalogStatusFilter, contains } from '../../common/validation/adminList.js';
import { findPage } from '../../common/utils/paging.js';
import type { ListAdminBooksQuery } from './book.validators.js';

export const findPublicBooks = async (
  query: FilterQuery<BookAttrs>,
  { skip, limit, sort }: { skip: number; limit: number; sort: CatalogSort }
): Promise<{ books: BookLean[]; total: number }> => {
  const [books, total] = await Promise.all([
    // _id breaks ties so a page boundary never repeats or skips a book.
    Book.find(query)
      .sort(catalogSortSpec(sort, 'title.en'))
      .skip(skip)
      .limit(limit)
      .lean<BookLean[]>()
      .exec(),
    Book.countDocuments(query).exec(),
  ]);
  return { books, total };
};

export const findById = async (id: string): Promise<BookLean | null> =>
  Book.findById(id).lean<BookLean>().exec();

// By ObjectId, slug, or a slug it used to have.
export const findByIdOrSlug = async (key: string): Promise<BookLean | null> =>
  Book.findOne(slugLookup(key)).lean<BookLean>().exec();

/** One page of the admin's book list; search and filters cover every book. */
export const findAdminBooks = (query: ListAdminBooksQuery) => {
  const filter: FilterQuery<BookAttrs> = {
    ...catalogStatusFilter(query.status),
    ...(query.genre ? { genre: query.genre } : {}),
    ...(query.search
      ? {
          $or: [
            { 'title.en': contains(query.search) },
            { 'title.ur': contains(query.search) },
            { author: contains(query.search) },
          ],
        }
      : {}),
  };
  return findPage<BookLean, BookAttrs>(Book, filter, { createdAt: -1, _id: -1 }, query);
};

export const createBook = async (payload: BookAttrs): Promise<BookLean> => {
  const created = await Book.create(payload);
  return created.toObject() as unknown as BookLean;
};

export const updateBookById = async (
  id: string,
  // $unset clears the legacy single coverImage once images are written.
  payload: Partial<BookAttrs> & {
    $unset?: Record<string, 1>;
    $addToSet?: { oldSlugs: string };
  }
): Promise<BookLean | null> =>
  Book.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  })
    .lean<BookLean>()
    .exec();

export const deleteBookById = async (id: string): Promise<BookLean | null> =>
  Book.findByIdAndDelete(id).lean<BookLean>().exec();

export const updateAvailabilityById = async (
  id: string,
  isAvailable: boolean
): Promise<BookLean | null> =>
  Book.findByIdAndUpdate(
    id,
    { isAvailable },
    {
      new: true,
      runValidators: true,
    }
  )
    .lean<BookLean>()
    .exec();

export const updateFeaturedById = async (
  id: string,
  isFeatured: boolean
): Promise<BookLean | null> =>
  Book.findByIdAndUpdate(
    id,
    { isFeatured },
    {
      new: true,
      runValidators: true,
    }
  )
    .lean<BookLean>()
    .exec();
