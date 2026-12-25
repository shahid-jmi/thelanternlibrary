import type { ReactNode } from 'react';
import { cn } from '@/app/lib/cn';
import SprigFrame from '@/app/components/SprigFrame';

/**
 * A list of items (the cart, the wishlist) written up like a page of the
 * shop's ledger: the framed paper with sprigs in its corners, each row
 * divided from the next by a dotted rule. `ribbon` hangs a red bookmark
 * ribbon from the top edge, for things kept for later.
 */
export default function LedgerSheet({
  ribbon = false,
  className,
  children,
}: {
  ribbon?: boolean;
  className?: string;
  /** The rows, as <li> elements. */
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'relative bg-card p-2 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_14px_32px_-10px_rgb(var(--shadow-ink)/calc(0.18*var(--shadow-k)))] sm:p-2.5',
        className
      )}
    >
      <SprigFrame small className="inset-2 sm:inset-2.5" />
      {ribbon && (
        // A silk bookmark, notched at its end, hanging over the top edge;
        // short enough to end above the first row.
        <span
          aria-hidden="true"
          className="absolute -top-1.5 end-10 z-10 h-10 w-5 bg-ember shadow-[0_3px_6px_rgb(var(--shadow-ink)/calc(0.25*var(--shadow-k)))] [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)] sm:end-14"
        />
      )}
      <ul className="relative divide-y divide-dotted divide-border px-3 py-4 sm:px-6 sm:py-5">
        {children}
      </ul>
    </div>
  );
}

/** A cover in the ledger: a small print with a fine gold edge and a soft shadow. */
export const LEDGER_COVER =
  'overflow-hidden rounded-[2px] border border-gold/50 bg-background shadow-[0_2px_6px_-1px_rgb(var(--shadow-ink)/calc(0.25*var(--shadow-k)))]';
