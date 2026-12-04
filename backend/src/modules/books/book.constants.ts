export const BOOK_GENRES = [
  'fiction',
  'non-fiction',
  'poetry',
  'religious',
  'children',
  'history',
  'science',
  'other',
] as const;

export const BOOK_LANGUAGES = ['english', 'urdu', 'persian', 'arabic', 'other'] as const;

export type BookGenre = (typeof BOOK_GENRES)[number];
export type BookLanguage = (typeof BOOK_LANGUAGES)[number];

export {
  TRANSLATION_LANGUAGES,
  type TranslationLanguage,
} from '../../common/constants/languages.js';

// Public catalogue paging. The default fills a few rows of the grid; the cap
// keeps one request from pulling the whole catalogue.
export const PUBLIC_BOOKS_DEFAULT_PAGE_SIZE = 24;
export const PUBLIC_BOOKS_MAX_PAGE_SIZE = 60;
