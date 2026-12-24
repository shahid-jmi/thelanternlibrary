import { Star } from 'lucide-react';
import { cn } from '@/app/lib/cn';

/**
 * Featured on/off as a single star: filled gold when featured, a faint
 * outline when not. Quieter than a pill on every row saying what isn't true.
 */
export default function StarToggle({
  on,
  onClick,
  label,
}: {
  on: boolean;
  onClick: () => void;
  /** Spoken and shown on hover, e.g. "Featured" / "Not featured". */
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-[44px] w-[44px] items-center justify-center rounded-full transition sm:h-8 sm:w-8',
        on
          ? 'text-accent hover:bg-gold/15'
          : 'opacity-35 hover:bg-gold/10 hover:text-accent hover:opacity-90'
      )}
    >
      <Star
        className={cn('h-[18px] w-[18px]', on && 'fill-gold')}
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </button>
  );
}
