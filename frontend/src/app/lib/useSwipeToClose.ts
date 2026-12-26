import { useEffect, type RefObject } from 'react';

/** How far (share of the panel's size) a drag must go to close on release. */
const CLOSE_DISTANCE = 1 / 3;
/** A quick flick closes however short it is (px per ms). */
const CLOSE_SPEED = 0.5;
/** Movement before the drag picks an axis, so taps and scrolls stay as they are. */
const AXIS_SLOP = 10;

/** Fields keep their own touches (selecting text, sliders). */
const OWN_TOUCH = 'input, textarea, select, [contenteditable="true"]';

/** Is `target`, or anything between it and `panel`, scrolled down from its top? */
function scrolledAboveTop(target: EventTarget | null, panel: HTMLElement) {
  for (
    let node = target instanceof Element ? target : null;
    node && node !== panel;
    node = node.parentElement
  ) {
    if (node.scrollTop > 0 && node.scrollHeight > node.clientHeight) return true;
  }
  return false;
}

/** Is `target`, or anything between it and `panel`, short of its bottom? */
function scrolledAboveBottom(target: EventTarget | null, panel: HTMLElement) {
  for (
    let node = target instanceof Element ? target : null;
    node && node !== panel;
    node = node.parentElement
  ) {
    if (
      node.scrollHeight > node.clientHeight &&
      node.scrollTop + node.clientHeight < node.scrollHeight - 1
    )
      return true;
  }
  return false;
}

/**
 * Lets a panel be swiped back off the edge it came in from, the way iOS
 * panels close. The panel follows the finger, the backdrop fades with it, and
 * on release it either closes or springs back.
 *
 * - `edge: 'end'` (side drawers such as the cart): swipe rightwards, or
 *   leftwards on right-to-left pages. Vertical drags are left alone so the
 *   panel's list still scrolls; give the panel `touch-pan-y` so the browser
 *   hands sideways drags to this hook.
 * - `edge: 'bottom'` (bottom sheets): swipe down. A drag inside content that
 *   is scrolled down scrolls it as usual; once the content is at its top (or
 *   the drag starts on the handle or header), pulling down moves the sheet.
 * - `edge: 'top'` (panels that drop down from the nav, such as the phone
 *   menu): swipe up, the mirror of a bottom sheet. Content that can still
 *   scroll down scrolls first; once it is at its bottom, pushing up moves the
 *   panel.
 *
 * Works on the CSS `translate` property, which Tailwind's translate-* classes
 * set, so the panel's own open/close transition carries on from where the
 * finger let go.
 */
export function useSwipeToClose({
  panelRef,
  backdropRef,
  enabled,
  onClose,
  edge = 'end',
}: {
  panelRef: RefObject<HTMLElement>;
  backdropRef?: RefObject<HTMLElement>;
  enabled: boolean;
  onClose: () => void;
  edge?: 'end' | 'bottom' | 'top';
}) {
  useEffect(() => {
    const panel = panelRef.current;
    if (!enabled || !panel) return;

    const closeAxis = edge === 'end' ? 'x' : 'y';
    // Which way along the axis closes it: up for a top panel, else down/out.
    const sign = edge === 'top' ? -1 : 1;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let startTarget: EventTarget | null = null;
    let axis: 'x' | 'y' | null = null;
    let dragging = false;
    let offset = 0;
    let tracking = false;
    // Side drawers: +1 leaves to the right (left-to-right pages), -1 to the left.
    let direction = 1;

    const panelSize = () => (closeAxis === 'y' ? panel.offsetHeight : panel.offsetWidth);

    const setDrag = (distance: number) => {
      panel.style.transition = 'none';
      panel.style.translate =
        closeAxis === 'y' ? `0 ${distance * sign}px` : `${distance * direction}px 0`;
      const backdrop = backdropRef?.current;
      if (backdrop) {
        backdrop.style.transition = 'none';
        backdrop.style.opacity = String(1 - distance / panelSize());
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
      tracking = false;
      if (event.touches.length !== 1) return;
      if (event.target instanceof Element && event.target.closest(OWN_TOUCH)) return;
      const touch = event.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = event.timeStamp;
      startTarget = event.target;
      axis = null;
      dragging = false;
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
        // A bottom sheet's scrolled-down content scrolls back up first.
        if (axis === 'y' && edge === 'bottom' && scrolledAboveTop(startTarget, panel)) {
          tracking = false;
          return;
        }
        // A top panel's content that can still scroll down does so first.
        if (axis === 'y' && edge === 'top' && scrolledAboveBottom(startTarget, panel)) {
          tracking = false;
          return;
        }
      }
      if (axis !== closeAxis) return;
      const distance = closeAxis === 'y' ? dy * sign : dx;
      // Only towards the edge it came from; the other way it stays put
      // (and a bottom sheet's content scrolls as usual).
      offset = Math.max(0, distance);
      if (offset > 0) {
        dragging = true;
        // Stop the content scrolling or rubber-banding under the finger too.
        if (event.cancelable) event.preventDefault();
      }
      if (dragging) setDrag(offset);
    };

    const onEnd = (event: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      if (!dragging || offset === 0) {
        clearDrag();
        return;
      }
      const speed = offset / Math.max(1, event.timeStamp - startTime);
      clearDrag();
      if (offset > panelSize() * CLOSE_DISTANCE || speed > CLOSE_SPEED) onClose();
    };

    const onCancel = () => {
      tracking = false;
      clearDrag();
    };

    panel.addEventListener('touchstart', onStart, { passive: true });
    // Not passive: a drag that moves the panel cancels the native scroll.
    panel.addEventListener('touchmove', onMove, { passive: false });
    panel.addEventListener('touchend', onEnd);
    panel.addEventListener('touchcancel', onCancel);
    return () => {
      panel.removeEventListener('touchstart', onStart);
      panel.removeEventListener('touchmove', onMove);
      panel.removeEventListener('touchend', onEnd);
      panel.removeEventListener('touchcancel', onCancel);
      clearDrag();
    };
  }, [panelRef, backdropRef, enabled, onClose, edge]);
}
