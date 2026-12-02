/**
 * Stops the page scrolling behind an overlay (cart drawer, lightbox) and
 * returns a function that undoes it.
 *
 * Locks <html>, not <body>: html carries overflow-x: hidden (theme.css), which
 * makes it the page's scroller. Hiding overflow on body instead turns body into
 * a second scroll box sitting at its top, so the page behind the overlay jumps
 * to the top until the overlay closes. Padding stands in for the vanished
 * scrollbar so the page doesn't shift sideways.
 */
export function lockPageScroll(): () => void {
  const root = document.documentElement;
  const previousOverflow = root.style.overflow;
  const previousPadding = root.style.paddingRight;
  const scrollbarWidth = window.innerWidth - root.clientWidth;

  root.style.overflow = 'hidden';
  if (scrollbarWidth > 0) root.style.paddingRight = `${scrollbarWidth}px`;

  return () => {
    root.style.overflow = previousOverflow;
    root.style.paddingRight = previousPadding;
  };
}
