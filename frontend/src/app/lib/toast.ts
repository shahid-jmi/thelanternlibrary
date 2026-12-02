import type { Mutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '@/i18n';

/**
 * Success toasts for mutations. A mutation opts in with `meta: { toast }`:
 * either an i18n key, or a function of the mutation's variables that returns
 * one (e.g. "added" vs "updated", "shown" vs "hidden"), or null for none.
 * One MutationCache handler (see App.tsx) shows it, so call sites stay as
 * they are. Errors are not toasted: forms and panels already show them inline.
 */
export type ToastMeta = string | ((variables: never) => string | null);

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: {
      toast?: ToastMeta;
    };
  }
}

export function toastMutationSuccess(
  variables: unknown,
  mutation: Mutation<unknown, unknown, unknown>
) {
  const meta = mutation.meta?.toast;
  if (!meta) return;
  const key =
    typeof meta === 'function' ? (meta as (v: unknown) => string | null)(variables) : meta;
  if (key) toast.success(i18n.t(key));
}

export { toast };
