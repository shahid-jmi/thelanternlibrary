/**
 * An empty bookshelf in the site's line-art style (like the chai cup and the
 * lantern): a plank on two brackets with one book standing and a second
 * leaning on it, and the rest of the shelf left open. Shown where a cart is
 * empty, in place of a generic bag icon. Colour comes from currentColor.
 */
export default function EmptyShelf({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {/* The standing book, with two bands on its spine. */}
      <path d="M22 50V20h9v30" />
      <path d="M22 26h9M22 44h9" opacity="0.6" />
      {/* The leaning one. */}
      <path d="M36 50h7l-5-22-7-1z" />
      {/* Plank and brackets. */}
      <path d="M6 50h84v4H6z" />
      <path d="M18 54v6h6M78 54v6h-6" opacity="0.7" />
    </svg>
  );
}
