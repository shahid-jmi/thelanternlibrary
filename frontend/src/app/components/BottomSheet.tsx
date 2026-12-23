import { useCallback, useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import { lockPageScroll } from '@/app/lib/scrollLock';
import { useSwipeToClose } from '@/app/lib/useSwipeToClose';

/**
 * A panel that slides up from the bottom of a phone screen (filters, quick
 * choices). Closes on Escape, the close button, a tap on the dimmed page or a
 * swipe down (from the handle or header, or once the content is at its top).
 * The footer (e.g. "Show results") stays pinned while the body scrolls.
 */
export default function BottomSheet({
  open,
  onClose,
  title,
  closeLabel,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  // Stable, so the swipe listeners aren't re-attached on every render.
  const close = useCallback(() => onCloseRef.current(), []);
  useSwipeToClose({ panelRef, backdropRef, enabled: open, onClose: close, edge: 'bottom' });

  // Keep the closed sheet out of the tab order. (React 18 has no `inert` prop.)
  useEffect(() => {
    rootRef.current?.toggleAttribute('inert', !open);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    const unlockScroll = lockPageScroll();
    document.addEventListener('keydown', onKey);
    return () => {
      unlockScroll();
      document.removeEventListener('keydown', onKey);
      returnFocusRef.current?.focus?.();
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={cn('fixed inset-0 z-[60]', !open && 'pointer-events-none invisible', className)}
      aria-hidden={!open}
    >
      <div
        ref={backdropRef}
        className={cn(
          'absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity duration-300',
          open ? 'opacity-100' : 'opacity-0'
        )}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-xl border-t border-border bg-background shadow-2xl transition-transform duration-300 ease-out',
          open ? 'translate-y-0' : 'translate-y-full'
        )}
      >
        {/* Grab handle: shows the sheet can be dragged down to close. */}
        <span aria-hidden="true" className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-border" />
        <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-2">
          <h2 id={titleId} className="text-xl tracking-[0.04em]">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border transition hover:bg-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
          {children}
        </div>
        {footer && (
          <div className="border-t border-border px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
