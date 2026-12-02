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
    i18n.addResourceBundle('ur', 'translation', module.default);
  });
  return urdu;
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
