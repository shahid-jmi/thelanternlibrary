import { useEffect, type RefObject } from 'react';

/** How far (share of the panel's width) a drag must go to close on release. */
const CLOSE_DISTANCE = 1 / 3;
/** A quick flick closes however short it is (px per ms). */
const CLOSE_SPEED = 0.5;
/** Movement before the drag picks an axis, so taps and scrolls stay as they are. */
const AXIS_SLOP = 10;

/**
 * Lets a side panel that slides in from the end edge (the cart drawer) be
 * swiped back off that edge, the way iOS panels close: rightwards, or
 * leftwards on right-to-left pages. The panel follows the finger, the backdrop
 * fades with it, and on release it either closes or springs back.
 *
 * Vertical drags are left alone so the panel's list still scrolls; give the
 * panel `touch-action: pan-y` (`touch-pan-y`) so the browser hands sideways
 * drags to this hook instead of treating them as its own gestures.
 *
 * Works on the CSS `translate` property, which Tailwind's translate-x-*
 * classes set, so the panel's own open/close transition carries on from where
 * the finger let go.
 */
export function useSwipeToClose({
  panelRef,
  backdropRef,
  enabled,
  onClose,
}: {
  panelRef: RefObject<HTMLElement>;
  backdropRef?: RefObject<HTMLElement>;
  enabled: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    const panel = panelRef.current;
    if (!enabled || !panel) return;

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let axis: 'x' | 'y' | null = null;
    let offset = 0;
    let tracking = false;
    // +1: the panel leaves to the right (left-to-right pages); -1: to the left.
    let direction = 1;

    const setDrag = (distance: number) => {
      panel.style.transition = 'none';
      panel.style.translate = `${distance * direction}px 0`;
      const backdrop = backdropRef?.current;
      if (backdrop) {
        backdrop.style.transition = 'none';
        backdrop.style.opacity = String(1 - distance / panel.offsetWidth);
      }
    };

    // Hand the panel back to its classes; their transition takes it from here.
    const clearDrag = () => {
      panel.style.transition = '';
      panel.style.translate = '';
      const backdrop = backdropRef?.current;
      if (backdrop) {
        backdrop.style.transition = '';
        backdrop.style.opacity = '';
      }
    };

    const onStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = event.timeStamp;
      axis = null;
      offset = 0;
      tracking = true;
      direction = getComputedStyle(panel).direction === 'rtl' ? -1 : 1;
    };

    const onMove = (event: TouchEvent) => {
      if (!tracking) return;
      const touch = event.touches[0];
      const dx = (touch.clientX - startX) * direction;
      const dy = touch.clientY - startY;
      if (axis === null) {
        if (Math.abs(dx) < AXIS_SLOP && Math.abs(dy) < AXIS_SLOP) return;
        axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }
      if (axis !== 'x') return;
      // Only towards the edge it came from; the other way it stays put.
      offset = Math.max(0, dx);
      setDrag(offset);
    };

    const onEnd = (event: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      if (axis !== 'x' || offset === 0) {
        clearDrag();
        return;
      }
      const speed = offset / Math.max(1, event.timeStamp - startTime);
      clearDrag();
      if (offset > panel.offsetWidth * CLOSE_DISTANCE || speed > CLOSE_SPEED) onClose();
    };

    const onCancel = () => {
      tracking = false;
      clearDrag();
    };

    panel.addEventListener('touchstart', onStart, { passive: true });
    panel.addEventListener('touchmove', onMove, { passive: true });
    panel.addEventListener('touchend', onEnd);
    panel.addEventListener('touchcancel', onCancel);
    return () => {
      panel.removeEventListener('touchstart', onStart);
      panel.removeEventListener('touchmove', onMove);
      panel.removeEventListener('touchend', onEnd);
      panel.removeEventListener('touchcancel', onCancel);
      clearDrag();
    };
  }, [panelRef, backdropRef, enabled, onClose]);
}
