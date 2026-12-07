// How long storefront data counts as fresh before React Query refetches it
// (on mount, window focus or reconnect). The app-wide default (30s, App.tsx)
// suits the admin; shoppers flicking between pages and tabs don't need the
// home page's half-dozen requests re-sent every 30 seconds. Admin edits made
// in this browser still show at once: their mutations invalidate these keys.

/** Rarely-changing content: categories, gallery, testimonials, store settings. */
export const CONTENT_STALE_TIME = 10 * 60_000;

/** Catalog listings and detail pages, whose stock labels can move. */
export const CATALOG_STALE_TIME = 2 * 60_000;
