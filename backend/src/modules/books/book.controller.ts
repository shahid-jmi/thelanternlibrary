import type { Request, Response } from 'express';

// Photos from the multipart "images" field (see uploadItemImages).
const filesOf = (req: Request) => (req.files as Express.Multer.File[] | undefined) ?? [];
import * as bookService from './book.service.js';
import { actorOf } from '../../common/utils/actor.js';
import type {
  GetPublicBookQuery,
  ListPublicBooksQuery,
  UpdateAvailabilityInput,
  UpdateFeaturedInput,
  UpsertBookInput,
} from './book.validators.js';
import type { ListAdminBooksQuery } from './book.validators.js';

export const listPublicBooks = async (req: Request, res: Response): Promise<void> => {
  const filters = req.query as unknown as ListPublicBooksQuery;
  res.json(await bookService.listPublicBooks(filters));
};

export const getPublicBookById = async (req: Request, res: Response): Promise<void> => {
  const { lang } = req.query as unknown as GetPublicBookQuery;
  const book = await bookService.getPublicBookById(req.params.id as string, lang);
  res.json(book);
};

export const listRelatedBooks = async (req: Request, res: Response): Promise<void> => {
  const { lang } = req.query as unknown as GetPublicBookQuery;
  res.json(await bookService.listRelatedBooks(req.params.id as string, lang));
};

export const listAdminBooks = async (req: Request, res: Response): Promise<void> => {
  res.json(await bookService.listAdminBooks(req.query as unknown as ListAdminBooksQuery));
};

export const getAdminBook = async (req: Request, res: Response): Promise<void> => {
  res.json(await bookService.getAdminBook(req.params.id as string));
};

export const createBook = async (req: Request, res: Response): Promise<void> => {
  const book = await bookService.createBook(
    req.body as UpsertBookInput,
    filesOf(req),
    actorOf(req)
  );
  res.status(201).json(book);
};

export const updateBook = async (req: Request, res: Response): Promise<void> => {
  const book = await bookService.updateBook(
    req.params.id as string,
    req.body as UpsertBookInput,
    filesOf(req),
    actorOf(req)
  );
  res.json(book);
};

export const deleteBook = async (req: Request, res: Response): Promise<void> => {
  await bookService.deleteBook(req.params.id as string);
  res.json({ message: 'Book deleted' });
};

export const updateAvailability = async (req: Request, res: Response): Promise<void> => {
  const { isAvailable } = req.body as UpdateAvailabilityInput;
  const book = await bookService.updateAvailability(req.params.id as string, isAvailable);
  res.json(book);
};

export const updateFeatured = async (req: Request, res: Response): Promise<void> => {
  const { isFeatured } = req.body as UpdateFeaturedInput;
  const book = await bookService.updateFeatured(req.params.id as string, isFeatured);
  res.json(book);
};
