import Book, { type BookLean } from './book.model.js';
import { getBookOptionSlugs } from '../book-options/bookOption.service.js';
import { upsertBookBodySchema } from './book.validators.js';
import { createBook } from './book.service.js';
import { parseCsv } from '../../common/utils/csv.js';
import AppError from '../../common/errors/AppError.js';
import type { Actor } from '../../common/utils/actor.js';

export const MAX_IMPORT_ROWS = 500;

// The columns the template has. Only the starred ones are required.
export const IMPORT_COLUMNS = [
  'title_en*',
  'title_ur',
  'author*',
  'description_en*',
  'description_ur',
  'price*',
  'compare_at_price',
  'genre*',
  'language*',
  'stock',
  'featured',
  'available',
] as const;

export interface ImportRowResult {
  // Line number in the file (the header is line 1).
  line: number;
  title: string;
  status: 'ready' | 'created' | 'duplicate' | 'error';
  errors: string[];
}

export interface ImportResult {
  dryRun: boolean;
  total: number;
  ready: number;
  created: number;
  duplicates: number;
  errors: number;
  rows: ImportRowResult[];
}

const YES = ['yes', 'y', 'true', '1'];
const NO = ['no', 'n', 'false', '0'];

const yesNo = (value: string, fallback: boolean): boolean | string => {
  const v = value.trim().toLowerCase();
  if (!v) return fallback;
  if (YES.includes(v)) return true;
  if (NO.includes(v)) return false;
  return `"${value}" should be yes or no`;
};

const sameBook = (title: string, author: string) =>
  `${title.trim().toLowerCase()}|${author.trim().toLowerCase()}`;

type OptionSlugs = Awaited<ReturnType<typeof getBookOptionSlugs>>;

const oneOf = (kind: 'genre' | 'language', options: OptionSlugs) =>
  `${kind} must be one of: ${options[kind].active.join(', ')}`;

/**
 * Checks (and, unless dryRun, creates) books from a CSV in the template's
 * format. Rows with errors, and books already in the catalogue (same title
 * and author), are reported and skipped; the rest are added one by one
 * through the normal create path, so stock history and slugs work as usual.
 */
export const importBooks = async (
  csv: string,
  { dryRun, actor }: { dryRun: boolean; actor: Actor }
): Promise<ImportResult> => {
  const [header = [], ...dataRows] = parseCsv(csv);
  const columns = header.map((name) => name.trim().toLowerCase().replace(/\*$/, ''));
  const missing = IMPORT_COLUMNS.filter((c) => c.endsWith('*'))
    .map((c) => c.slice(0, -1))
    .filter((c) => !columns.includes(c));
  if (missing.length > 0) {
    throw new AppError(`Missing columns: ${missing.join(', ')}`, 400);
  }
  if (dataRows.length > MAX_IMPORT_ROWS) {
    throw new AppError(`At most ${MAX_IMPORT_ROWS} books per file`, 400);
  }

  const [existing, options] = await Promise.all([
    Book.find({}, { title: 1, author: 1 }).lean<BookLean[]>().exec(),
    getBookOptionSlugs(),
  ]);
  const seen = new Set(existing.map((book) => sameBook(book.title.en, book.author)));
  const rows: ImportRowResult[] = [];

  for (const [index, cells] of dataRows.entries()) {
    const line = index + 2;
    const cell = (name: string) => (cells[columns.indexOf(name)] ?? '').trim();
    const title = cell('title_en');
    const errors: string[] = [];

    const genre = cell('genre').toLowerCase();
    const language = cell('language').toLowerCase();
    const featured = yesNo(cell('featured'), false);
    const available = yesNo(cell('available'), true);
    if (typeof featured === 'string') errors.push(`featured: ${featured}`);
    if (typeof available === 'string') errors.push(`available: ${available}`);

    const parsed = upsertBookBodySchema.safeParse({
      title: { en: title, ...(cell('title_ur') ? { ur: cell('title_ur') } : {}) },
      description: {
        en: cell('description_en'),
        ...(cell('description_ur') ? { ur: cell('description_ur') } : {}),
      },
      author: cell('author'),
      price: cell('price').replace(/[₹,\s]/g, ''),
      compareAtPrice: cell('compare_at_price').replace(/[₹,\s]/g, ''),
      genre,
      language,
      stock: cell('stock'),
      isFeatured: featured === true,
      isAvailable: available !== false,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path = String(issue.path[0] ?? '');
        // Reported below, with the list to pick from.
        if (path !== 'genre' && path !== 'language') errors.push(issue.message);
      }
    }
    // Must be in the admin's lists (Genres & languages).
    if (!options.genre.all.has(genre)) errors.push(oneOf('genre', options));
    if (!options.language.all.has(language)) errors.push(oneOf('language', options));

    if (errors.length > 0) {
      rows.push({ line, title, status: 'error', errors });
      continue;
    }
    const key = sameBook(title, cell('author'));
    if (seen.has(key)) {
      rows.push({ line, title, status: 'duplicate', errors: ['Already in the catalogue'] });
      continue;
    }
    seen.add(key);

    if (dryRun) {
      rows.push({ line, title, status: 'ready', errors: [] });
      continue;
    }
    try {
      await createBook(parsed.data!, [], actor);
      rows.push({ line, title, status: 'created', errors: [] });
    } catch (error) {
      rows.push({
        line,
        title,
        status: 'error',
        errors: [error instanceof Error ? error.message : 'Could not create'],
      });
    }
  }

  const count = (status: ImportRowResult['status']) =>
    rows.filter((row) => row.status === status).length;
  return {
    dryRun,
    total: rows.length,
    ready: count('ready'),
    created: count('created'),
    duplicates: count('duplicate'),
    errors: count('error'),
    rows,
  };
};
