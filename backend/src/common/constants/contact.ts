// The shop's contact email: the one saved in admin Settings → Store → Contact
// email, or this until one is saved. Everything that shows it reads it through
// contactEmailOf (public settings, receipts); the storefront reads it from the
// public settings. frontend/src/app/lib/site.ts keeps the same fallback only
// for the moment before settings load (a test keeps the two equal).
// Confirm the real address before launch (LAUNCH_CHECKLIST.md).
export const DEFAULT_CONTACT_EMAIL = 'hello@lanternlibrary.com';

export const contactEmailOf = (store: { email?: string | null }): string =>
  store.email?.trim() || DEFAULT_CONTACT_EMAIL;
