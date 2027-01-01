import type { LocalizedText } from '../../common/models/localizedText.js';

// A book's genre and language are picked from lists the admin manages
// (Genres & languages in the dashboard). Each entry has a fixed slug, which is
// what a book stores ("poetry", "urdu"), and a name in English and Urdu for
// the shop to show.
export const BOOK_OPTION_KINDS = ['genre', 'language'] as const;
export type BookOptionKind = (typeof BOOK_OPTION_KINDS)[number];

export const BOOK_OPTION_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const BOOK_OPTION_SLUG_MAX_LENGTH = 40;
export const BOOK_OPTION_NAME_MAX_LENGTH = 60;

export interface DefaultBookOption {
  slug: string;
  name: LocalizedText;
}

// The lists the shop started with, when genres and languages were fixed in
// code. They are written to the database the first time either list is read
// and found empty, so every book saved before then keeps a valid value. After
// that the database is the only source; editing these changes nothing.
export const DEFAULT_BOOK_OPTIONS: Record<BookOptionKind, DefaultBookOption[]> = {
  genre: [
    { slug: 'fiction', name: { en: 'Fiction', ur: 'افسانہ' } },
    { slug: 'non-fiction', name: { en: 'Non-fiction', ur: 'غیر افسانوی' } },
    { slug: 'poetry', name: { en: 'Poetry', ur: 'شاعری' } },
    { slug: 'religious', name: { en: 'Religious', ur: 'مذہبی' } },
    { slug: 'children', name: { en: 'Children', ur: 'بچوں کے لیے' } },
    { slug: 'history', name: { en: 'History', ur: 'تاریخ' } },
    { slug: 'science', name: { en: 'Science', ur: 'سائنس' } },
    { slug: 'other', name: { en: 'Other', ur: 'دیگر' } },
  ],
  language: [
    { slug: 'english', name: { en: 'English', ur: 'انگریزی' } },
    { slug: 'urdu', name: { en: 'Urdu', ur: 'اردو' } },
    { slug: 'persian', name: { en: 'Persian', ur: 'فارسی' } },
    { slug: 'arabic', name: { en: 'Arabic', ur: 'عربی' } },
    { slug: 'other', name: { en: 'Other', ur: 'دیگر' } },
  ],
};
