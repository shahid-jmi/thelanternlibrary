import type { FilterQuery } from 'mongoose';
import NotFoundError from '../../common/errors/NotFoundError.js';
import * as bookRepository from './book.repository.js';
import {
  toAdminBookDto,
  toPublicBookDto,
  type AdminBookDto,
  type PublicBookDto,
} from './book.mapper.js';
import {
  applyImagePlan,
  deleteItemImagesQuietly,
  imagesOf,
  planImages,
} from '../../common/services/item-images.service.js';
import type { TranslationLanguage } from './book.constants.js';
import type { BookAttrs, BookLean } from './book.model.js';
import type { ListPublicBooksQuery, UpsertBookInput } from './book.validators.js';
import { getDefaultLowStockThreshold } from '../settings/settings.service.js';
import { applyStockFromForm } from '../inventory/inventory.service.js';
import type { Actor } from '../../common/utils/actor.js';
import { escapeRegex } from '../../common/utils/regex.js';
import { isSlugFree, slugTaken, slugUpdate } from '../../common/utils/slug.js';
import Book from './book.model.js';
import { queueBackInStockCheck } from '../stock-alerts/stockAlert.service.js';
import { assertBookOptionsExist } from '../book-options/bookOption.service.js';
import { pageWindow } from '../../common/utils/paging.js';
import type { AdminPage } from '../../common/validation/adminList.js';
import type { ListAdminBooksQuery } from './book.validators.js';

interface UploadedFile {
  buffer: Buffer;
}

const IMAGE_PREFIX = 'books';

const buildPublicBookQuery = ({
  genre,
  language,
  available,
  inStock,
  featured,
  search,
}: ListPublicBooksQuery): FilterQuery<BookAttrs> => {
  const query: FilterQuery<BookAttrs> = {};

  if (genre) {
    query.genre = genre;
  }

  if (language) {
    query.language = language;
  }

  if (available !== undefined) {
    query.isAvailable = available;
  }

  if (featured !== undefined) {
    query.isFeatured = featured;
  }

  if (inStock) {
    query.isAvailable = true;
    query.stock = { $ne: 0 };
  }

  if (search) {
    const pattern = { $regex: escapeRegex(search), $options: 'i' };
    query.$or = [{ 'title.en': pattern }, { 'title.ur': pattern }, { author: pattern }];
  }

  return query;
};

export interface PublicBookPage {
  books: PublicBookDto[];
  total: number;
  page: number;
  pageSize: number;
}

export const listPublicBooks = async (filters: ListPublicBooksQuery): Promise<PublicBookPage> => {
  const { page, pageSize, sort } = filters;
  const query = buildPublicBookQuery(filters);
  const [{ books, total }, threshold] = await Promise.all([
    bookRepository.findPublicBooks(query, {
      ...pageWindow({ page, pageSize }),
      sort,
    }),
    getDefaultLowStockThreshold(),
  ]);
  return {
    books: books.map((book) => toPublicBookDto(book, filters.lang, threshold)),
    total,
    page,
    pageSize,
  };
};

export const getPublicBookById = async (
  id: string,
  lang: TranslationLanguage = 'en'
): Promise<PublicBookDto> => {
  const book = await bookRepository.findByIdOrSlug(id);

  if (!book) {
    throw new NotFoundError('Book not found');
  }

  return toPublicBookDto(book, lang, await getDefaultLowStockThreshold());
};

export const RELATED_LIMIT = 8;

// "You may also like": more by the same author first, then the same genre,
// newest first, only books that can be bought. Never the book itself.
export const listRelatedBooks = async (
  id: string,
  lang: TranslationLanguage = 'en'
): Promise<PublicBookDto[]> => {
  const book = await bookRepository.findByIdOrSlug(id);
  if (!book) throw new NotFoundError('Book not found');

  const base = { _id: { $ne: book._id }, isAvailable: true };
  const page = { skip: 0, limit: RELATED_LIMIT, sort: 'newest' as const };
  const [{ books: byAuthor }, threshold] = await Promise.all([
    bookRepository.findPublicBooks({ ...base, author: book.author }, page),
    getDefaultLowStockThreshold(),
  ]);
  const seen = new Set(byAuthor.map((item) => item._id.toString()));
  const room = RELATED_LIMIT - byAuthor.length;
  const { books: byGenre } =
    room > 0
      ? await bookRepository.findPublicBooks(
          { ...base, genre: book.genre, author: { $ne: book.author } },
          { ...page, limit: room }
        )
      : { books: [] };

  return [...byAuthor, ...byGenre.filter((item) => !seen.has(item._id.toString()))].map((item) =>
    toPublicBookDto(item, lang, threshold)
  );
};

export const listAdminBooks = async (
  query: ListAdminBooksQuery
): Promise<AdminPage<AdminBookDto>> => {
  const [{ items, total }, threshold] = await Promise.all([
    bookRepository.findAdminBooks(query),
    getDefaultLowStockThreshold(),
  ]);
  return {
    items: items.map((book) => toAdminBookDto(book, threshold)),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
};

/** One book for the admin's edit form. */
export const getAdminBook = async (id: string): Promise<AdminBookDto> => {
  const [book, threshold] = await Promise.all([
    Book.findById(id).lean<BookLean>().exec(),
    getDefaultLowStockThreshold(),
  ]);
  if (!book) throw new NotFoundError('Book not found');
  return toAdminBookDto(book, threshold);
};

const toAdminDto = async (book: Parameters<typeof toAdminBookDto>[0]): Promise<AdminBookDto> =>
  toAdminBookDto(book, await getDefaultLowStockThreshold());

export const createBook = async (
  payload: UpsertBookInput,
  files: UploadedFile[],
  actor: Actor
): Promise<AdminBookDto> => {
  const { stock = null, imageOrder, slug, ...fields } = payload;
  await assertBookOptionsExist(fields);
  if (slug && !(await isSlugFree(Book, slug))) throw slugTaken(slug);
  const { images, uploaded } = await applyImagePlan(
    planImages([], files.length, imageOrder),
    files,
    IMAGE_PREFIX
  );

  let book;
  try {
    book = await bookRepository.createBook({
      ...fields,
      ...(slug ? { slug } : {}),
      compareAtPrice: fields.compareAtPrice ?? null,
      lowStockThreshold: fields.lowStockThreshold ?? null,
      shippingClass: fields.shippingClass ?? null,
      ratingAverage: 0,
      ratingCount: 0,
      stock: null,
      isAvailable: fields.isAvailable ?? true,
      isFeatured: fields.isFeatured ?? false,
      images,
    });
  } catch (error) {
    await deleteItemImagesQuietly(uploaded);
    throw error;
  }

  if (stock !== null) {
    await applyStockFromForm(
      { itemType: 'book', _id: book._id, title: book.title.en },
      null,
      stock,
      actor
    );
    book.stock = stock;
  }

  return toAdminDto(book);
};

export const updateBook = async (
  id: string,
  payload: UpsertBookInput,
  files: UploadedFile[],
  actor: Actor
): Promise<AdminBookDto> => {
  const { stock, imageOrder, slug, ...fields } = payload;
  const existingBook = await bookRepository.findById(id);

  if (!existingBook) {
    throw new NotFoundError('Book not found');
  }

  await assertBookOptionsExist(fields);

  const plan = planImages(imagesOf(existingBook), files.length, imageOrder);
  const { images, uploaded } = await applyImagePlan(plan, files, IMAGE_PREFIX);

  let updatedBook;
  try {
    updatedBook = await bookRepository.updateBookById(id, {
      ...fields,
      ...(await slugUpdate(Book, existingBook, {
        requested: slug,
        oldTitle: existingBook.title.en,
        newTitle: fields.title.en,
        fallback: 'book',
      })),
      images,
      $unset: { coverImage: 1 },
    });
  } catch (error) {
    await deleteItemImagesQuietly(uploaded);
    throw error;
  }

  if (!updatedBook) {
    await deleteItemImagesQuietly(uploaded);
    throw new NotFoundError('Book not found');
  }

  // Only now that the book points at its new images is it safe to delete
  // the ones it dropped.
  await deleteItemImagesQuietly(plan.removed);

  // Stock goes through the inventory service so the change is recorded in
  // the item's stock history. Left out of the form = unchanged.
  if (stock !== undefined && stock !== (existingBook.stock ?? null)) {
    await applyStockFromForm(
      { itemType: 'book', _id: updatedBook._id, title: updatedBook.title.en },
      existingBook.stock ?? null,
      stock,
      actor
    );
    updatedBook.stock = stock;
  }

  // Back on sale (made available, or restocked from the form)? Tell anyone waiting.
  if (updatedBook.isAvailable) queueBackInStockCheck({ itemType: 'book', itemId: id });

  return toAdminDto(updatedBook);
};

export const deleteBook = async (id: string): Promise<void> => {
  const deletedBook = await bookRepository.deleteBookById(id);

  if (!deletedBook) {
    throw new NotFoundError('Book not found');
  }

  await deleteItemImagesQuietly(imagesOf(deletedBook));
};

export const updateAvailability = async (
  id: string,
  isAvailable: boolean
): Promise<AdminBookDto> => {
  const updatedBook = await bookRepository.updateAvailabilityById(id, isAvailable);

  if (!updatedBook) {
    throw new NotFoundError('Book not found');
  }

  if (isAvailable) queueBackInStockCheck({ itemType: 'book', itemId: id });

  return toAdminDto(updatedBook);
};

export const updateFeatured = async (id: string, isFeatured: boolean): Promise<AdminBookDto> => {
  const updatedBook = await bookRepository.updateFeaturedById(id, isFeatured);

  if (!updatedBook) {
    throw new NotFoundError('Book not found');
  }

  return toAdminDto(updatedBook);
};
