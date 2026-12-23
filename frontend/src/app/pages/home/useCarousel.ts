import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Horizontal card row. Tracks whether the row actually overflows so callers
 * can hide the arrows and centre the cards when everything already fits —
 * with only a few featured items, arrows that do nothing and a half-empty
 * left-aligned row look broken.
 *
 * `contentKey` should change whenever the set of cards changes (e.g. a filter
 * switch), so the row resets to the start and re-measures.
 */
export function useCarousel(contentKey?: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);

  const measure = useCallback(() => {
    const node = ref.current;
    if (!node) return;
    // 1px slack absorbs sub-pixel rounding at fractional zoom levels.
    // In right-to-left pages scrollLeft runs from 0 down to negative values,
    // so the distance from the start is its absolute value.
    const fromStart = Math.abs(node.scrollLeft);
    setOverflowing(node.scrollWidth > node.clientWidth + 1);
    setAtStart(fromStart <= 1);
    setAtEnd(fromStart + node.clientWidth >= node.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(node);
    node.addEventListener('scroll', measure, { passive: true });
    return () => {
      resizeObserver.disconnect();
      node.removeEventListener('scroll', measure);
    };
  }, [measure]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.scrollTo({ left: 0 });
    // Wait a frame so the new cards are laid out before measuring.
    const frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [contentKey, measure]);

  /** 1 moves towards the end of the row, -1 back towards its start, in either text direction. */
  const scrollBy = (direction: number) => {
    const node = ref.current;
    if (!node) return;
    const rtl = getComputedStyle(node).direction === 'rtl';
    node.scrollBy({ left: direction * (rtl ? -300 : 300), behavior: 'smooth' });
  };

  return { ref, scrollBy, overflowing, atStart, atEnd };
}
