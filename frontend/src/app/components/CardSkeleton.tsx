export default function CardSkeleton({
  aspect = 'aspect-[2/3]',
  print = false,
}: {
  aspect?: string;
  /**
   * For the keepsake grids: no author line, as keepsake cards have none.
   * Both shapes follow the shop card (see ShopCard), so nothing jumps when
   * the real cards arrive.
   */
  print?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="flex h-full flex-col rounded-sm border border-border/70 bg-card p-2 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_6px_18px_rgb(var(--shadow-ink)/calc(0.07*var(--shadow-k)))] sm:p-2.5"
    >
      <div className={`shimmer rounded-[2px] ${aspect}`} />
      {/* The card's lines: label, title, (author), then the footer's
          hairline with the price and the action either side of it. */}
      <div className="flex flex-1 flex-col px-0.5 pt-3 sm:px-1 sm:pt-3.5">
        <div className="shimmer h-3 w-14 rounded-sm" />
        <div className="shimmer mt-2 h-4 w-3/4 rounded-sm sm:h-5" />
        {!print && <div className="shimmer mt-2 h-3 w-1/2 rounded-sm" />}
        <div className="mt-auto pt-3">
          <div className="flex items-center justify-between border-t border-border/70 pt-3 pb-1.5">
            <div className="shimmer h-4 w-12 rounded-sm" />
            <div className="shimmer h-4 w-20 rounded-sm" />
          </div>
        </div>
      </div>
    </div>
  );
}
