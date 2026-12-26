import type { ReactNode } from 'react';
import { cn } from '@/app/lib/cn';

/**
 * The parts every shop card shares (books and keepsakes alike): one paper
 * card whose own margin is the mat round the picture, the words under it,
 * and a footer line with the price on one side and the action on the other,
 * like the last line of a receipt.
 *
 * An unavailable item stays on the shelf greyed out: its picture and words
 * fade to grey, with a red "Sold out" stamp across the corner of the picture
 * so the reason reads at a glance, and the footer says so in plain words.
 */

/** The card itself. Muted cards fade, but lift a little less on hover. */
export function cardShell(muted: boolean): string {
  return cn(
    'group relative flex h-full flex-col rounded-sm border p-2 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_6px_18px_rgb(var(--shadow-ink)/calc(0.07*var(--shadow-k)))] transition duration-300 focus-within:ring-2 focus-within:ring-ember/50 sm:p-2.5',
    muted
      ? 'border-border/60 bg-card/60'
      : 'border-border/70 bg-card hover:-translate-y-1 hover:border-ember/50 hover:shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k))),0_14px_30px_rgb(var(--shadow-ink)/calc(0.12*var(--shadow-k)))] motion-reduce:hover:translate-y-0'
  );
}

/** Grey for the picture and the words of an unavailable item (the stamp stays red). */
/**
 * How many cards at the start of a shop grid load first: the row a phone
 * (two across) shows as the page opens.
 */
export const FIRST_ROW_PRIORITY = 2;

export const MUTED_IMAGE = 'grayscale opacity-70';
export const MUTED_TEXT = 'opacity-70';

/** The ink stamp across an unavailable item's picture. The reason is told to screen readers apart. */
export function SoldOutStamp({ label }: { label: string }) {
  return (
    <span
      aria-hidden="true"
      className="absolute start-2.5 top-3 z-10 -rotate-[8deg] rounded-[2px] border-[1.5px] border-ember/80 bg-card/85 px-2 py-0.5 text-sm leading-tight tracking-caps text-ember [font-variant-caps:all-small-caps] rtl:rotate-[8deg]"
    >
      {label}
    </span>
  );
}

/**
 * Price on one side, the action on the other, under a hairline. On a narrow
 * card the action wraps beneath the price rather than squeezing it.
 */
export function CardFooter({ price, action }: { price: ReactNode; action: ReactNode }) {
  return (
    <div className="mt-auto pt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-border/70 pt-1.5">
        <div className="py-1.5">{price}</div>
        {action}
      </div>
    </div>
  );
}

/** What an unavailable card's footer says, where the button would be. */
export function UnavailableNote({ children }: { children: ReactNode }) {
  return <span className="py-2 text-sm italic opacity-80">{children}</span>;
}
