/**
 * Switch-style checkbox for forms (Active / Available / Featured, etc), on a
 * tile that fills with the form section's colour (--tone) while it is on.
 * A real checkbox under the hood (keyboard + form semantics), styled as a
 * track + thumb via the `peer` siblings below it.
 */
export default function Toggle({
  id,
  checked,
  onChange,
  label,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label
      htmlFor={id}
      className="toggle-tile inline-flex cursor-pointer select-none items-center gap-3 rounded-lg border border-border bg-input-background px-4 py-3 text-sm transition hover:border-[var(--button-border)] max-sm:w-full"
    >
      <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className="absolute inset-0 rounded-full border border-border bg-input-background transition-colors peer-checked:border-[color:var(--tone,var(--ember))] peer-checked:bg-[var(--tone,var(--ember))] peer-focus-visible:ring-3 peer-focus-visible:ring-ember/30"
        />
        <span
          aria-hidden
          className="absolute left-0.5 h-5 w-5 rounded-full bg-card-foreground transition-transform peer-checked:translate-x-5 peer-checked:bg-[var(--on-tone,var(--ember-foreground))]"
        />
      </span>
      {label}
    </label>
  );
}
