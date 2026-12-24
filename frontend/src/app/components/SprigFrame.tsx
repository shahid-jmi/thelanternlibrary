import { BotanicalCorner } from '@/app/components/Botanicals';
import { cn } from '@/app/lib/cn';

/**
 * The site's framed paper: a hairline rule set in from the sheet's edge with
 * a botanical sprig in each corner, as on the Chai Khana invitation, the
 * login forms and the policy pages. Lies over its parent (which must be
 * positioned) and takes no clicks.
 */
export default function SprigFrame({
  className,
  small = false,
}: {
  /** Where the rule sits, as inset classes; defaults to 10px in, 12px from lg. */
  className?: string;
  /** Smaller sprigs, for cards rather than whole sheets. */
  small?: boolean;
}) {
  // Written out in full so Tailwind finds every class.
  const pos = small
    ? {
        tl: '-left-1.5 -top-1.5',
        tr: '-right-1.5 -top-1.5',
        bl: '-bottom-1.5 -left-1.5',
        br: '-bottom-1.5 -right-1.5',
      }
    : {
        tl: '-left-2 -top-2',
        tr: '-right-2 -top-2',
        bl: '-bottom-2 -left-2',
        br: '-bottom-2 -right-2',
      };
  const sprig = cn('absolute text-accent opacity-35', small ? 'h-14 w-14' : 'h-20 w-20');
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute border border-accent/50',
        className ?? 'inset-2.5 lg:inset-3'
      )}
    >
      <BotanicalCorner className={cn(sprig, pos.tl, 'rotate-90')} />
      <BotanicalCorner flip className={cn(sprig, pos.tr, '-rotate-90')} />
      <BotanicalCorner flip className={cn(sprig, pos.bl, 'rotate-90')} />
      <BotanicalCorner className={cn(sprig, pos.br, '-rotate-90')} />
    </span>
  );
}
