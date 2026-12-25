import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react';

/**
 * Positions a portalled popover (fixed, so section sheets with
 * overflow-hidden can't clip it) next to its trigger: below it, or above
 * when there is more room there; start-aligned (end in RTL) and kept on
 * screen. Follows the trigger while the page scrolls or resizes, and calls
 * `onOutside` for a pointer press outside both.
 */
export function useAnchoredPopover({
  open,
  triggerRef,
  popoverRef,
  width,
  height,
  rtl,
  onOutside,
}: {
  open: boolean;
  triggerRef: RefObject<HTMLElement>;
  popoverRef: RefObject<HTMLElement>;
  width: number;
  height: number;
  rtl: boolean;
  onOutside: () => void;
}) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const below = window.innerHeight - rect.bottom;
    const top =
      below < height + gap && rect.top > below ? rect.top - height - gap : rect.bottom + gap;
    const preferred = rtl ? rect.right - width : rect.left;
    const left = Math.max(8, Math.min(preferred, window.innerWidth - width - 8));
    setPosition({ top: Math.max(8, top), left });
  }, [triggerRef, width, height, rtl]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      onOutside();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, onOutside, popoverRef, triggerRef]);

  return { position: open ? position : null };
}

/** The sheet the date and time pickers open in. */
export const POPOVER_SHEET =
  'fixed z-[60] rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k))),0_18px_40px_-8px_rgb(var(--shadow-ink)/calc(0.3*var(--shadow-k)))] animate-in fade-in-0 zoom-in-95 duration-150';
