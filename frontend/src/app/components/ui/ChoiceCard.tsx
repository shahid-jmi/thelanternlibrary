import type { ReactNode } from 'react';
import { cn } from '@/app/lib/cn';

/** Chosen and not-chosen edges for choice cards: no fill, a rust edge. */
export const CHOICE_ON = 'border-[color:var(--leaf)] shadow-[inset_0_0_0_1px_var(--leaf)]';
export const CHOICE_OFF = 'border-border hover:border-[var(--button-border)]';

/**
 * One option of a radio group (delivery speed, payment, gift delivery), as a
 * quiet card:
 * plain paper, a rust edge and a rust dot when chosen. A real radio under the
 * hood, so arrow keys move between options.
 */
export default function ChoiceCard({
  name,
  value,
  checked,
  disabled = false,
  onChange,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3.5 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[color:var(--leaf)]/30',
        checked ? CHOICE_ON : CHOICE_OFF,
        disabled && 'cursor-not-allowed'
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition',
          checked ? 'border-[color:var(--leaf)]' : 'border-[var(--button-border)]',
          disabled && 'opacity-50'
        )}
      >
        <span
          className={cn(
            'h-2 w-2 rounded-full bg-[var(--leaf)] transition-transform',
            checked ? 'scale-100' : 'scale-0'
          )}
        />
      </span>
      <span className="min-w-0">{children}</span>
    </label>
  );
}
