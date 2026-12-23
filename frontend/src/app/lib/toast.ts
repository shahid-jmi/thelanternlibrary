import type { Mutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '@/i18n';

/** The admin toaster's id: pass as `toasterId` to show a toast there. */
export const ADMIN_TOASTER_ID = 'admin';

export type ToastMeta = string | ((variables: never) => string | null);

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: {
      toast?: ToastMeta;
    };
  }
}

/**
 * Success toasts for mutations. A mutation opts in with `meta: { toast }`:
 * either an i18n key, or a function of the mutation's variables that returns
 * one (e.g. "added" vs "updated", "shown" vs "hidden"), or null for none.
 * One MutationCache handler (see App.tsx) shows it, so call sites stay as
 * they are. Errors are not toasted: forms and panels already show them inline.
 */
export function toastMutationSuccess(
  variables: unknown,
  mutation: Mutation<unknown, unknown, unknown>
) {
  const meta = mutation.meta?.toast;
  if (!meta) return;
  const key =
    typeof meta === 'function' ? (meta as (v: unknown) => string | null)(variables) : meta;
  if (!key) return;
  // Admin results go to the larger, top-centre toaster (see AppToaster);
  // storefront ones (account details, addresses) to the compact default.
  const onAdmin = window.location.pathname.startsWith('/admin');
  toast.success(i18n.t(key), onAdmin ? { toasterId: ADMIN_TOASTER_ID } : undefined);
}

/**
 * True the first time it is asked for `name` in this browser session, false
 * after. For "added" toasts: the first one tells a new shopper where things
 * went; after that the button's own state and the header's hop are enough.
 * If storage is unavailable (some private modes), it always says true, so
 * the shopper still gets the toast rather than nothing.
 */
export function firstTimeThisSession(name: string) {
  const key = `lantern:seen:${name}`;
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    // Storage blocked: fall through and show it.
  }
  return true;
}

export { toast };
