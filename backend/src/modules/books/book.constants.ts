// A genre or language slug ("poetry", "urdu"). The lists are managed in the
// admin and stored in the database (modules/book-options).
export type BookGenre = string;
export type BookLanguage = string;

export {
  TRANSLATION_LANGUAGES,
  type TranslationLanguage,
} from '../../common/constants/languages.js';

// Public catalogue paging. The default fills a few rows of the grid; the cap
// keeps one request from pulling the whole catalogue.
export const PUBLIC_BOOKS_DEFAULT_PAGE_SIZE = 24;
export const PUBLIC_BOOKS_MAX_PAGE_SIZE = 60;
