import type { HTMLAttributes } from 'react';
import { cn } from '@/app/lib/cn';

export type BadgeTone = 'success' | 'gold' | 'danger' | 'neutral' | 'muted';

const TONES: Record<BadgeTone, { pill: string; dot: string }> = {
  success: { pill: 'border-lake/30 bg-lake/10 text-lake', dot: 'bg-lake' },
  gold: { pill: 'border-accent/35 bg-gold/15 text-accent', dot: 'bg-gold' },
  danger: {
    pill: 'border-destructive/30 bg-destructive/10 text-destructive',
    dot: 'bg-destructive',
  },
  neutral: { pill: 'border-border bg-secondary', dot: 'bg-ember' },
  muted: { pill: 'border-dashed border-border opacity-65', dot: 'border border-current' },
};

/**
 * Status pill: a tinted chip with a leading dot. `tone` picks the colour;
 * without one, `active` maps to success (on) or muted (off), which is what
 * the available/active columns in the admin tables want.
 */
export default function Badge({
  active = true,
  tone,
  dot = true,
  className,
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { active?: boolean; tone?: BadgeTone; dot?: boolean }) {
  const style = TONES[tone ?? (active ? 'success' : 'muted')];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs leading-none',
        style.pill,
        className
      )}
      {...props}
    >
      {dot && (
        <span aria-hidden="true" className={cn('h-1.5 w-1.5 shrink-0 rounded-full', style.dot)} />
      )}
      {children}
    </span>
  );
}
