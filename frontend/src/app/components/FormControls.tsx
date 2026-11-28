export function FilterSelect({
  label,
  allLabel,
  value,
  onChange,
  values,
  formatLabel = (item) => item,
}: {
  label: string;
  allLabel: string;
  value: string;
  onChange: (value: string) => void;
  values: readonly string[];
  /** Display text for each option value (e.g. a translation lookup). */
  formatLabel?: (item: string) => string;
}) {
  return (
    <select
      value={value}
      aria-label={label}
      onChange={(event) => onChange(event.target.value)}
      className="h-11 rounded-sm border border-border bg-input-background px-3 text-sm outline-none transition focus:border-ember focus:ring-2 focus:ring-ember/25"
    >
      <option value="">{allLabel}</option>
      {values.map((item) => (
        <option key={item} value={item}>
          {formatLabel(item)}
        </option>
      ))}
    </select>
  );
}
