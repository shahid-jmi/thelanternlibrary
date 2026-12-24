import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '@/app/lib/useConfirm';

/**
 * Stable text for comparing a form's values with what it started from. Files
 * (new photos) count by name and size, since JSON drops them.
 */
export const formSnapshot = (values: unknown) =>
  JSON.stringify(values, (_key, value: unknown) =>
    value instanceof File ? `file:${value.name}:${value.size}` : value
  );

/**
 * Warns before a form with unsaved changes is left behind: on Cancel
 * (`confirmLeave`), on any link inside the app (sidebar, header…), and on
 * reload or closing the tab (the browser's own prompt). Leaving after a
 * save goes through `navigate()`, which isn't stopped.
 *
 * The app uses <BrowserRouter>, which can't block navigation, so links are
 * caught with one click listener instead. The browser's Back button isn't
 * caught.
 */
export function useUnsavedChanges(dirty: boolean): {
  confirmLeave: (leave: () => void) => void;
  /** For the save bar's "Unsaved changes" note. */
  dirty: boolean;
  dialog: ReactNode;
} {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { confirm, dialog } = useConfirm();
  const allowed = useRef(false);

  const ask = useCallback(
    () =>
      confirm(t('admin.unsaved.message'), {
        title: t('admin.unsaved.title'),
        confirmLabel: t('admin.unsaved.discard'),
        cancelLabel: t('admin.unsaved.keepEditing'),
      }),
    [confirm, t]
  );

  const confirmLeave = useCallback(
    (leave: () => void) => {
      if (!dirty || allowed.current) {
        leave();
        return;
      }
      void ask().then((discard) => {
        if (!discard) return;
        allowed.current = true;
        leave();
      });
    },
    [ask, dirty]
  );

  useEffect(() => {
    if (!dirty) return;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (allowed.current) return;
      event.preventDefault();
      // Older browsers need returnValue set to show their prompt.
      event.returnValue = '';
    };

    // Capture phase on the document runs before React Router's own click
    // handler, so stopping the event here keeps the page where it is.
    const onClick = (event: MouseEvent) => {
      if (allowed.current || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.('a[href]');
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target && link.target !== '_self') return;
      if (link.hasAttribute('download')) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      void ask().then((discard) => {
        if (!discard) return;
        allowed.current = true;
        navigate(url.pathname + url.search + url.hash);
      });
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty, ask, navigate]);

  return { confirmLeave, dirty, dialog };
}
