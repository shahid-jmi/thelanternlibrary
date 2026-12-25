import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enTranslations from '@/locales/en.json';

export type Language = 'en' | 'ur';

const LANGUAGE_KEY = 'bookstore-lang';

function savedLanguage(): Language {
  try {
    return localStorage.getItem(LANGUAGE_KEY) === 'ur' ? 'ur' : 'en';
  } catch {
    return 'en';
  }
}

// English ships in the main bundle (it is also the fallback). Urdu is its own
// chunk, fetched only by readers who pick it, so English visitors never
// download it.
let urdu: Promise<void> | null = null;
function loadUrdu(): Promise<void> {
  urdu ??= import('@/locales/ur.json').then((module) => {
    i18n.addResourceBundle('ur', 'translation', module.default, true, false);
  });
  return Promise.all([urdu, adminRequested ? loadAdminLanguage('ur') : null]).then(() => undefined);
}

// The dashboard's own strings (en.admin.json / ur.admin.json) are kept out of
// the main bundle: shoppers never need them. The admin pages fetch them along
// with their own chunk (App.tsx). The few admin.* keys the shop itself uses
// (Cancel, Edit, the unsaved-changes prompt…) stay in en.json / ur.json; a
// test (localeSplit.test.ts) keeps it that way.
let adminRequested = false;
const adminLoads: Partial<Record<Language, Promise<void>>> = {};
function loadAdminLanguage(language: Language): Promise<void> {
  adminLoads[language] ??= (
    language === 'ur' ? import('@/locales/ur.admin.json') : import('@/locales/en.admin.json')
  ).then((module) => {
    i18n.addResourceBundle(language, 'translation', module.default, true, false);
  });
  return adminLoads[language];
}

/** Fetches the admin strings: English (the fallback) and, for Urdu readers, Urdu. */
export function loadAdminTranslations(): Promise<void> {
  adminRequested = true;
  const languages: Language[] = i18n.language === 'ur' ? ['en', 'ur'] : ['en'];
  return Promise.all(languages.map(loadAdminLanguage)).then(() => undefined);
}

const initialLanguage = savedLanguage();

void i18n.use(initReactI18next).init({
  resources: { en: { translation: enTranslations } },
  partialBundledLanguages: true,
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/** Resolves once the saved language's translations are in (main.tsx waits for it). */
export const i18nReady: Promise<void> =
  initialLanguage === 'ur' ? loadUrdu().catch(() => undefined) : Promise.resolve();

/** Switch language, fetching its translations first if needed, and remember it. */
export async function setLanguage(language: Language): Promise<void> {
  if (language === 'ur') await loadUrdu();
  await i18n.changeLanguage(language);
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // Storage blocked: the choice just won't survive a reload.
  }
}

export default i18n;
