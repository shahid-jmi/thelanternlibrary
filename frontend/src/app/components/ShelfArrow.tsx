/**
 * The arrow on the shelf scroll buttons, drawn like a pen stroke rather than
 * a font's ‹ ›: a shaft with a slight bow, two curved barbs, and the small
 * diamond from the site's hairline ornaments at its tail. Points the way the
 * row will move, so it mirrors in right-to-left pages. On hover (inside a
 * `group` button) it leans a touch further that way.
 */
export default function ShelfArrow({ direction }: { direction: 'back' | 'forward' }) {
  const back = direction === 'back';
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`h-5 w-5 transition-[translate] duration-300 [transition-timing-function:cubic-bezier(0.25,1,0.5,1)] ${
        back
          ? '-scale-x-100 group-hover:-translate-x-0.5 rtl:scale-x-100 rtl:group-hover:translate-x-0.5'
          : 'group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5'
      }`}
    >
      {/* Drawn pointing forward (right); back is the same, mirrored. */}
      <path d="M6.2 12.4c4.2-.5 8.6-.5 13.3 0" />
      <path d="M15.2 7.6c1.3 2 2.7 3.5 4.3 4.8-1.7 1.2-3.1 2.7-4.3 4.7" />
      <path d="M2.6 12.4 4.4 10.6l1.8 1.8-1.8 1.8z" strokeWidth="1" />
    </svg>
  );
}
