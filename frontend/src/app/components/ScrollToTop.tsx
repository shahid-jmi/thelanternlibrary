import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

// How long to keep a hash target in view while the page above it settles
// (images, shelves and other data loading in push it down).
const SETTLE_MS = 2500;
// Stop once the target has stayed put for this many frames (~0.5s).
const STABLE_FRAMES = 30;

/**
 * BrowserRouter keeps the previous page's scroll offset on navigation, so a
 * link clicked halfway down one page would open the next page halfway down.
 *
 * - New pages without a hash start at the top.
 * - Back/forward (POP) is left to the browser's own scroll restoration.
 * - Hash links (/#contact) scroll to their section. Coming from another page
 *   (or a fresh load) the section may not exist yet, and content loading in
 *   above it shifts it down, so we keep it in view until it stops moving or
 *   the reader scrolls themselves. On the same page it is one smooth scroll.
 */
export default function ScrollToTop() {
  const { pathname, hash, key } = useLocation();
  const navigationType = useNavigationType();
  const previousPath = useRef<string | null>(null);

  // Layout effect: reset before paint, so the new page never flashes at the old offset.
  useLayoutEffect(() => {
    if (navigationType === 'POP' || hash) return;
    window.scrollTo(0, 0);
  }, [pathname, hash, key, navigationType]);

  useEffect(() => {
    const isFirstLoad = previousPath.current === null;
    const samePage = previousPath.current === pathname;
    previousPath.current = pathname;

    // Back/forward keeps the browser's restored position, except on a fresh
    // load, where the browser couldn't find the section before React drew it.
    if (!hash || (navigationType === 'POP' && !isFirstLoad)) return;

    const id = decodeURIComponent(hash.slice(1));

    if (samePage) {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    let cancelled = false;
    let frame = 0;
    let lastTop: number | null = null;
    let stableFrames = 0;
    const deadline = performance.now() + SETTLE_MS;

    // The reader taking over (scrolling, tapping, keys) ends the chase.
    const stop = () => {
      cancelled = true;
    };
    const userEvents = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    userEvents.forEach((name) => window.addEventListener(name, stop, { passive: true }));

    const tick = () => {
      if (cancelled) return;
      const target = document.getElementById(id);
      if (target) {
        const top = target.getBoundingClientRect().top + window.scrollY;
        if (top !== lastTop) {
          target.scrollIntoView({ behavior: 'instant', block: 'start' });
          lastTop = top;
          stableFrames = 0;
        } else if (++stableFrames >= STABLE_FRAMES) {
          return;
        }
      }
      if (performance.now() < deadline) frame = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      userEvents.forEach((name) => window.removeEventListener(name, stop));
    };
  }, [pathname, hash, key, navigationType]);

  return null;
}
