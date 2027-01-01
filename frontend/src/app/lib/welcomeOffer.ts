import type { WelcomeOfferTerms } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';

// The offer the shop announces: of the coupons switched to "Show in the
// popup" (admin Coupons), the newest usable one, headlined by its
// description. The popup shows each offer once per browser
// (WelcomeOfferPopup), checkout offers it (WelcomeOfferCard), and so does
// the account page. Whether an order can have it is the server's call.

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** The voucher's big figure: "10%" / "₹200". */
export const offerFigure = (terms: WelcomeOfferTerms): string =>
  terms.discountType === 'percent' ? `${terms.value}%` : formatPrice(terms.value);

/** "15 January" in the reader's language. */
export const offerDate = (iso: string, lang: string): string =>
  new Date(iso).toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  });

/** "First order only · Up to ₹300 off · On orders of ₹999 or more · Ends 15 January". */
export const offerSmallPrint = (terms: WelcomeOfferTerms, t: Translate, lang: string): string =>
  [
    terms.firstOrderOnly && t('welcomeOffer.firstOrderOnly'),
    terms.discountType === 'percent' &&
      terms.maxDiscount !== null &&
      t('welcomeOffer.upTo', { amount: formatPrice(terms.maxDiscount) }),
    terms.minSubtotal !== null &&
      t('welcomeOffer.minOrder', { amount: formatPrice(terms.minSubtotal) }),
    terms.endsAt && t('welcomeOffer.ends', { date: offerDate(terms.endsAt, lang) }),
  ]
    .filter(Boolean)
    .join(' · ');

// The offers this browser has shown in the popup: each shows once, and a new
// one shows even after an older one was closed.
const SEEN_KEY = 'welcome-offer-seen';
const SEEN_KEEP = 20;
// Set when the popup sends someone to sign up or sign in, so the shop can
// tell them the offer is waiting once they're back.
const PENDING_KEY = 'welcome-offer-pending';

const seenIds = (): string[] => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

export const welcomeOfferSeen = (id: string): boolean => seenIds().includes(id);

export const markWelcomeOfferSeen = (id: string): void => {
  try {
    const ids = [id, ...seenIds().filter((seen) => seen !== id)].slice(0, SEEN_KEEP);
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
  } catch {
    // Private mode or storage off: the popup may show again; no harm.
  }
};

export const welcomeOfferPending = (): boolean => {
  try {
    return localStorage.getItem(PENDING_KEY) === '1';
  } catch {
    return false;
  }
};

export const setWelcomeOfferPending = (on: boolean): void => {
  try {
    if (on) localStorage.setItem(PENDING_KEY, '1');
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    // As above.
  }
};

// Pages where a popup would get in the way: buying, signing in, the admin,
// order and unsubscribe links from emails.
const QUIET_PATHS =
  /^\/(cart|checkout|account|admin|order|reset-password|newsletter|cart-reminders|book\/[^/]+\/order)(\/|$)/;

export const isQuietPath = (pathname: string): boolean => QUIET_PATHS.test(pathname);

/** Sign-up / sign-in links that come back to `here` afterwards. */
export const accountLink = (page: 'register' | 'login', here: string): string =>
  `/account/${page}?next=${encodeURIComponent(here)}`;
