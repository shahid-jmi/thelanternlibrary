import { usePublicSettings } from '@/app/queries/orders';
import { CONTACT_EMAIL } from '@/app/lib/site';

/** The shop's email: the one saved in admin Settings, else the built-in one. */
export function useContactEmail(): string {
  return usePublicSettings().data?.contact?.email || CONTACT_EMAIL;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
