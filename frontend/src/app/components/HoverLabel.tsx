import type { ReactNode } from 'react';
import { cn } from '@/app/lib/cn';

/**
 * A small label under an icon-only control, shown on hover (after a short
 * pause, so it doesn't flash as the pointer passes) and on keyboard focus.
 * Hidden from screen readers: the control's own aria-label already says it.
 * Not on touch screens, where there is no hover to reveal it.
 */
export default function HoverLabel({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  /** Visibility classes belong here, not on the child, so a hidden control
   *  leaves no empty slot in the bar. */
  className?: string;
}) {
  return (
    <span className={cn('group/tip relative inline-flex shrink-0', className)}>
      {children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 -translate-y-0.5 whitespace-nowrap rounded-sm bg-primary px-2 py-1 text-xs text-primary-foreground opacity-0 shadow-[0_4px_12px_rgb(var(--shadow-ink)/calc(0.18*var(--shadow-k)))] transition duration-150 group-hover/tip:translate-y-0 group-hover/tip:opacity-100 group-hover/tip:delay-300 group-has-[:focus-visible]/tip:translate-y-0 group-has-[:focus-visible]/tip:opacity-100 motion-reduce:transition-none [@media(hover:none)]:hidden"
      >
        {label}
      </span>
    </span>
  );
}
