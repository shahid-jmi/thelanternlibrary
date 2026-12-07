import { SelectControl, fieldClass } from '@/app/components/FormField';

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
    <SelectControl
      value={value}
      aria-label={label}
      onChange={(event) => onChange(event.target.value)}
      className={`h-11 cursor-pointer !text-sm ${fieldClass(false)}`}
    >
      <option value="">{allLabel}</option>
      {values.map((item) => (
        <option key={item} value={item}>
          {formatLabel(item)}
        </option>
      ))}
    </SelectControl>
  );
}
