import { cn } from '@/app/lib/cn';

/**
 * The thin gold rule with a small diamond under headings.
 * - `center`: rule, diamond, rule, centred (section titles, receipts, footer).
 * - `start`: diamond then a rule fading out, under a left-aligned page title.
 * The width and spacing come from `className` (e.g. `mt-4 max-w-[10rem]`).
 */
export default function GoldRule({
  align = 'center',
  className,
}: {
  align?: 'center' | 'start';
  className?: string;
}) {
  if (align === 'start') {
    return (
      <div aria-hidden="true" className={cn('flex items-center gap-2', className)}>
        <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
        <span className="h-px flex-1 bg-gradient-to-r from-gold/70 to-transparent rtl:bg-gradient-to-l" />
      </div>
    );
  }
  return (
    <div aria-hidden="true" className={cn('mx-auto flex items-center gap-2', className)}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70" />
      <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/70" />
    </div>
  );
}
