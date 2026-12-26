// Fixed shop details shared across pages. Values that differ per environment
// still come from env vars, but are read once here.
export { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '@/app/lib/seoShared';

// The shop's email comes from admin Settings → Contact email, through the
// public settings (useContactEmail); the backend fills in its default when
// none is saved (backend/src/common/constants/contact.ts). This copy is only
// for the moment before settings load; site.test.ts keeps it equal.
export const CONTACT_EMAIL = 'hello@lanternlibrary.com';
export const LOCATION = 'Srinagar, Kashmir';

export const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || '';
// WhatsApp wants digits only: no +, spaces or dashes.
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}`;

// Before launch, VITE_COMING_SOON=true (Production only) shows visitors a
// holding page. The admin panel stays reachable, so the shop can be filled.
export const COMING_SOON = import.meta.env.VITE_COMING_SOON === 'true';
