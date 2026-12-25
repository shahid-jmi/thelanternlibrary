import { cn } from '@/app/lib/cn';

/**
 * A setting that is on or off, as a plain row: the label (and an optional
 * line saying what it does) at the start, the switch at the end. No box and
 * no tinted block; only the switch changes, taking the leaf's rust when on.
 * Rows that follow one another are divided by a hairline (index.css).
 *
 * A real checkbox under the hood (keyboard + form semantics), drawn as a
 * track + thumb via the `peer` siblings below it.
 */
export default function Toggle({
  id,
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  /** What switching it does, under the label. */
  description?: string;
  /** Held still, e.g. while the change saves. */
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'toggle-row group/toggle flex w-full max-w-xl cursor-pointer select-none items-center justify-between gap-6 py-2.5 text-sm',
        disabled && 'cursor-wait',
        className
      )}
    >
      <span className="min-w-0">
        <span className="block leading-snug">{label}</span>
        {description && (
          <span
            id={`${id}-description`}
            className="mt-0.5 block text-xs leading-relaxed opacity-70"
          >
            {description}
          </span>
        )}
      </span>
      <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          aria-describedby={description ? `${id}-description` : undefined}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className="absolute inset-0 rounded-full bg-foreground/15 shadow-[inset_0_1px_2px_rgb(var(--shadow-ink)/calc(0.18*var(--shadow-k)))] transition-colors group-hover/toggle:bg-foreground/22 peer-checked:bg-[var(--leaf)] peer-checked:group-hover/toggle:brightness-110 peer-focus-visible:ring-3 peer-focus-visible:ring-[color:var(--leaf)]/30"
        />
        <span
          aria-hidden
          className="absolute start-0.5 h-5 w-5 rounded-full bg-switch-knob shadow-[0_1px_3px_rgb(var(--shadow-ink)/calc(0.35*var(--shadow-k)))] transition-transform peer-checked:translate-x-5 rtl:peer-checked:-translate-x-5"
        />
      </span>
    </label>
  );
}
