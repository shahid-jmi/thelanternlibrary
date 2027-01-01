import type { Types } from 'mongoose';
import ConflictError from '../../common/errors/ConflictError.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import ValidationError from '../../common/errors/ValidationError.js';
import type { ErrorDetail } from '../../common/errors/AppError.js';
import type { LocalizedText } from '../../common/models/localizedText.js';
import type { TranslationLanguage } from '../../common/constants/languages.js';
import { getLocalizedField } from '../../common/utils/localize.js';
import Book from '../books/book.model.js';
import BookOption, { type BookOptionLean } from './bookOption.model.js';
import {
  BOOK_OPTION_KINDS,
  BOOK_OPTION_SLUG_PATTERN,
  DEFAULT_BOOK_OPTIONS,
  type BookOptionKind,
} from './bookOption.constants.js';
import type { CreateBookOptionInput, UpdateBookOptionInput } from './bookOption.validators.js';

const SORT = { sortOrder: 1, 'name.en': 1, _id: 1 } as const;

const KIND_LABEL: Record<BookOptionKind, string> = { genre: 'genre', language: 'language' };

const isDuplicateKey = (error: unknown): boolean =>
  (error as { code?: unknown } | null)?.code === 11000;

const humanize = (slug: string): string =>
  slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

const findAll = (): Promise<BookOptionLean[]> =>
  BookOption.find().sort(SORT).lean<BookOptionLean[]>().exec();

// Two first requests at once could both write the starting list before the
// unique index exists (the API Lambda doesn't build indexes); keep one of each.
const dedupe = (options: BookOptionLean[]): BookOptionLean[] => {
  const seen = new Set<string>();
  return options.filter((option) => {
    const key = `${option.kind}:${option.slug}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/**
 * Writes the starting list for any kind that has no entries yet: the values
 * that used to be fixed in code, plus any other value a book already has, so
 * no existing book is left pointing at nothing. Runs once per database (a
 * kind is never emptied afterwards: the last entry can't be deleted).
 */
const seedMissingKinds = async (options: BookOptionLean[]): Promise<boolean> => {
  const missing = BOOK_OPTION_KINDS.filter((kind) => !options.some((o) => o.kind === kind));
  if (missing.length === 0) return false;

  const docs = [];
  for (const kind of missing) {
    const defaults = DEFAULT_BOOK_OPTIONS[kind];
    const known = new Set(defaults.map((option) => option.slug));
    const used = (await Book.distinct(kind).exec()) as unknown[];
    const extra = used.filter(
      (value): value is string =>
        typeof value === 'string' && BOOK_OPTION_SLUG_PATTERN.test(value) && !known.has(value)
    );
    docs.push(
      ...defaults.map((option, index) => ({
        kind,
        slug: option.slug,
        name: option.name,
        isActive: true,
        sortOrder: index,
      })),
      ...extra.map((slug, index) => ({
        kind,
        slug,
        name: { en: humanize(slug) },
        isActive: true,
        sortOrder: defaults.length + index,
      }))
    );
  }

  try {
    await BookOption.insertMany(docs, { ordered: false });
  } catch (error) {
    // Another request wrote them first.
    if (!isDuplicateKey(error)) throw error;
  }
  return true;
};

/** Every genre and language, hidden ones included, in display order. */
export const getAllBookOptions = async (): Promise<BookOptionLean[]> => {
  const options = await findAll();
  if (await seedMissingKinds(options)) return dedupe(await findAll());
  return dedupe(options);
};

const ofKind = (options: BookOptionLean[], kind: BookOptionKind) =>
  options.filter((option) => option.kind === kind);

// ---- Public -----------------------------------------------------------------

export interface PublicBookOptionDto {
  slug: string;
  name: string;
  // Hidden ones are still sent, so a book that has one can show its name;
  // the shop leaves them out of its filters.
  isActive: boolean;
}

export interface PublicBookOptionsDto {
  genres: PublicBookOptionDto[];
  languages: PublicBookOptionDto[];
}

export const listPublicBookOptions = async (
  lang: TranslationLanguage = 'en'
): Promise<PublicBookOptionsDto> => {
  const options = await getAllBookOptions();
  const toDto = (option: BookOptionLean): PublicBookOptionDto => ({
    slug: option.slug,
    name: getLocalizedField(option.name, lang),
    isActive: option.isActive,
  });
  return {
    genres: ofKind(options, 'genre').map(toDto),
    languages: ofKind(options, 'language').map(toDto),
  };
};

// ---- Admin ------------------------------------------------------------------

export interface AdminBookOptionDto {
  _id: Types.ObjectId;
  kind: BookOptionKind;
  slug: string;
  name: LocalizedText;
  isActive: boolean;
  sortOrder: number;
  // Books that have it; only options no book uses can be deleted.
  bookCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminBookOptionsDto {
  genres: AdminBookOptionDto[];
  languages: AdminBookOptionDto[];
}

const toAdminDto = (option: BookOptionLean, bookCount: number): AdminBookOptionDto => ({
  _id: option._id,
  kind: option.kind,
  slug: option.slug,
  name: option.name,
  isActive: option.isActive,
  sortOrder: option.sortOrder ?? 0,
  bookCount,
  createdAt: option.createdAt,
  updatedAt: option.updatedAt,
});

const countBooksBy = async (kind: BookOptionKind): Promise<Map<string, number>> => {
  const rows = await Book.aggregate<{ _id: string; count: number }>([
    { $group: { _id: `$${kind}`, count: { $sum: 1 } } },
  ]).exec();
  return new Map(rows.map((row) => [row._id, row.count]));
};

const countBooksUsing = (option: Pick<BookOptionLean, 'kind' | 'slug'>): Promise<number> =>
  Book.countDocuments({ [option.kind]: option.slug }).exec();

export const listAdminBookOptions = async (): Promise<AdminBookOptionsDto> => {
  const [options, genreCounts, languageCounts] = await Promise.all([
    getAllBookOptions(),
    countBooksBy('genre'),
    countBooksBy('language'),
  ]);
  const counts = { genre: genreCounts, language: languageCounts };
  const toDto = (option: BookOptionLean) =>
    toAdminDto(option, counts[option.kind].get(option.slug) ?? 0);
  return {
    genres: ofKind(options, 'genre').map(toDto),
    languages: ofKind(options, 'language').map(toDto),
  };
};

const slugTaken = (kind: BookOptionKind) =>
  new ConflictError(`A ${KIND_LABEL[kind]} with this web address already exists`, [
    { path: 'slug', msg: `A ${KIND_LABEL[kind]} with this web address already exists` },
  ]);

export const createBookOption = async (
  input: CreateBookOptionInput
): Promise<AdminBookOptionDto> => {
  // Loading the list first also writes the starting list on a fresh
  // database, before this entry would make the kind look set up.
  const sameKind = ofKind(await getAllBookOptions(), input.kind);
  if (sameKind.some((option) => option.slug === input.slug)) throw slugTaken(input.kind);

  const sortOrder =
    input.sortOrder ??
    sameKind.reduce((max, option) => Math.max(max, option.sortOrder ?? 0), -1) + 1;

  try {
    const created = await BookOption.create({
      kind: input.kind,
      slug: input.slug,
      name: input.name,
      isActive: input.isActive ?? true,
      sortOrder,
    });
    return toAdminDto(created.toObject() as unknown as BookOptionLean, 0);
  } catch (error) {
    if (isDuplicateKey(error)) throw slugTaken(input.kind);
    throw error;
  }
};

export const updateBookOption = async (
  id: string,
  input: UpdateBookOptionInput
): Promise<AdminBookOptionDto> => {
  const updated = await BookOption.findByIdAndUpdate(
    id,
    {
      name: input.name,
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
    { new: true, runValidators: true }
  )
    .lean<BookOptionLean>()
    .exec();
  if (!updated) throw new NotFoundError('Not found');
  return toAdminDto(updated, await countBooksUsing(updated));
};

export const deleteBookOption = async (id: string): Promise<void> => {
  const option = await BookOption.findById(id).lean<BookOptionLean>().exec();
  if (!option) throw new NotFoundError('Not found');
  const label = KIND_LABEL[option.kind];

  const inUse = await countBooksUsing(option);
  if (inUse > 0) {
    throw new ConflictError(
      `${inUse} book${inUse === 1 ? ' still has' : 's still have'} this ${label}. ` +
        `Change ${inUse === 1 ? 'it' : 'them'} to another ${label} first, or hide this one instead.`
    );
  }
  const others = await BookOption.countDocuments({ kind: option.kind, _id: { $ne: option._id } });
  if (others === 0) {
    throw new ConflictError(`Keep at least one ${label}; add another before deleting this one.`);
  }

  await BookOption.deleteOne({ _id: option._id }).exec();
};

// ---- Used by books -----------------------------------------------------------

/**
 * Checks a book's genre and language against the lists. Hidden entries are
 * accepted, so a book that already has one can still be saved.
 */
export const assertBookOptionsExist = async ({
  genre,
  language,
}: {
  genre: string;
  language: string;
}): Promise<void> => {
  const options = await getAllBookOptions();
  const has = (kind: BookOptionKind, slug: string) =>
    options.some((option) => option.kind === kind && option.slug === slug);
  const details: ErrorDetail[] = [];
  if (!has('genre', genre)) details.push({ path: 'genre', msg: 'Genre is invalid' });
  if (!has('language', language)) details.push({ path: 'language', msg: 'Language is invalid' });
  if (details.length > 0) throw new ValidationError('Validation failed', details);
};

/** All slugs of each kind, and the ones on show (for messages). */
export const getBookOptionSlugs = async (): Promise<
  Record<BookOptionKind, { all: Set<string>; active: string[] }>
> => {
  const options = await getAllBookOptions();
  const of = (kind: BookOptionKind) => {
    const list = ofKind(options, kind);
    return {
      all: new Set(list.map((option) => option.slug)),
      active: list.filter((option) => option.isActive).map((option) => option.slug),
    };
  };
  return { genre: of('genre'), language: of('language') };
};
