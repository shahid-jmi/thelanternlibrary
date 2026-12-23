export default function CardSkeleton({
  aspect = 'aspect-[2/3]',
  print = false,
}: {
  aspect?: string;
  /**
   * Shaped like the full-size ProductCard (the keepsake grids): the photo on a
   * cream mat, the words underneath on the paper with no box around them, so
   * nothing jumps when the real cards arrive.
   */
  print?: boolean;
}) {
  if (print) {
    return (
      <div aria-hidden="true">
        <div className="rounded-sm border border-border/70 bg-card p-1.5 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_6px_18px_rgba(46,26,8,0.08)] sm:p-2">
          <div className={`shimmer rounded-sm ${aspect}`} />
        </div>
        <div className="px-0.5 pt-3 sm:px-1 sm:pt-4">
          <div className="shimmer h-3 w-16 rounded-sm" />
          <div className="shimmer mt-2 h-4 w-3/4 rounded-sm sm:h-5" />
          <div className="shimmer mt-3 h-4 w-14 rounded-sm" />
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-sm border border-border/70 bg-card p-2 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_6px_18px_rgba(46,26,8,0.07)] sm:p-3">
      <div className={`shimmer rounded-sm ${aspect}`} />
      {/* The boxed BookCard's lines: genre, title, author, price, then the
          Add to Cart button, so the card keeps its height when it loads. */}
      <div className="px-0.5 pb-0.5 pt-3 sm:px-1 sm:pb-1 sm:pt-4">
        <div className="shimmer h-3 w-14 rounded-sm" />
        <div className="shimmer mt-2 h-4 w-3/4 rounded-sm sm:h-5" />
        <div className="shimmer mt-2 h-3 w-1/2 rounded-sm" />
        <div className="shimmer mt-3 h-4 w-16 rounded-sm" />
        <div className="shimmer mt-2 h-10 w-full rounded-sm sm:h-9" />
      </div>
    </div>
  );
}
