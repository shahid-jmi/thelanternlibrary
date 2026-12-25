import { useState, type HTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ChevronDown, Eye, EyeOff, Lock, Mail, Phone } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import DatePicker from '@/app/components/DatePicker';
import TimePicker from '@/app/components/TimePicker';

/**
 * Shared look for every text field, select and textarea: a soft inset well
 * that warms on hover and, on focus, takes the Chinar leaf's rust
 * (--leaf). Exported so one-off inputs can match.
 */
export const fieldClass = (hasError: boolean) =>
  cn(
    'w-full rounded-lg border bg-input-background px-3 text-sm max-sm:text-[16px] shadow-[inset_0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k)))] outline-none transition placeholder:italic placeholder:opacity-70 focus:bg-card',
    hasError
      ? 'border-destructive/70 focus:ring-2 focus:ring-destructive/20'
      : 'border-border hover:border-[var(--button-border)] focus:border-[color:var(--leaf)] focus:ring-3 focus:ring-[color:color-mix(in_srgb,var(--leaf)_20%,transparent)]'
  );

type InputMode = HTMLAttributes<HTMLInputElement>['inputMode'];
type EnterKeyHint = HTMLAttributes<HTMLInputElement>['enterKeyHint'];

/**
 * Which on-screen keyboard a phone should show. Phone numbers get the dial
 * pad; whole-number fields (prices, stock — the validators only allow
 * integers) get the digit pad, since iOS shows a full symbol keyboard for a
 * bare type="number".
 */
const defaultInputMode = (type: string, step?: string): InputMode | undefined => {
  if (type === 'tel') return 'tel';
  if (type === 'email') return 'email';
  if (type === 'number') return step && step.includes('.') ? 'decimal' : 'numeric';
  return undefined;
};

/** Fields that say what they take with an icon, without each form asking. */
const TYPE_ICONS: Partial<Record<string, ReactNode>> = {
  email: <Mail className="h-4 w-4" />,
  tel: <Phone className="h-4 w-4" />,
  password: <Lock className="h-4 w-4" />,
};

export function FieldShell({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  // The shared "This field is required" names its field instead: "Author is required".
  const message =
    error && error === t('validation.required')
      ? t('validation.requiredNamed', { field: label })
      : error;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm tracking-[0.01em]">
        {label}
      </label>
      {children}
      {/* Kept while an error shows: hints often say what the field wants. */}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-relaxed opacity-70">
          {hint}
        </p>
      )}
      {/* Always rendered (and announced by aria-describedby) so the layout
          doesn't jump when an error appears. */}
      <p
        id={`${id}-error`}
        className={cn(
          'mt-1.5 flex min-h-4 items-center gap-1 text-xs text-destructive transition-opacity',
          error ? 'opacity-100' : 'opacity-0'
        )}
      >
        {message && <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
        {message || ' '}
      </p>
    </div>
  );
}

export function FieldInput({
  id,
  label,
  hint,
  type = 'text',
  value,
  onChange,
  onBlur,
  error,
  dir,
  autoComplete,
  min,
  step,
  placeholder,
  inputMode,
  enterKeyHint,
  maxLength,
  autoCapitalize,
  adornment = TYPE_ICONS[type],
}: {
  id: string;
  label: string;
  hint?: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'date' | 'datetime-local';
  value: string | number;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  dir?: 'ltr' | 'rtl';
  autoComplete?: string;
  min?: string;
  step?: string;
  placeholder?: string;
  /** Override the keyboard picked from `type` (e.g. "numeric" for a pincode). */
  inputMode?: InputMode;
  /** Label on the keyboard's return key: "next", "done", "send"… */
  enterKeyHint?: EnterKeyHint;
  maxLength?: number;
  autoCapitalize?: 'off' | 'none' | 'on' | 'sentences' | 'words' | 'characters';
  /** Small tinted block before the field: a unit ("₹", "%") or an icon. */
  adornment?: ReactNode;
}) {
  const { t } = useTranslation();
  const isPassword = type === 'password';
  const isDate = type === 'date' || type === 'datetime-local';
  const [revealed, setRevealed] = useState(false);
  const describedBy = cn(
    typeof adornment === 'string' && `${id}-unit`,
    hint && `${id}-hint`,
    `${id}-error`
  );

  if (isDate) {
    return (
      <FieldShell id={id} label={label} hint={hint} error={error}>
        <DateControl
          id={id}
          withTime={type === 'datetime-local'}
          value={String(value)}
          onChange={onChange}
          onBlur={onBlur}
          min={min}
          error={Boolean(error)}
          describedBy={describedBy}
        />
      </FieldShell>
    );
  }

  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="group/field relative flex">
        {adornment && (
          <span
            id={`${id}-unit`}
            className="field-adornment flex w-11 shrink-0 items-center justify-center rounded-s-lg border border-e-0 border-border"
          >
            {adornment}
          </span>
        )}
        <input
          id={id}
          type={isPassword && revealed ? 'text' : type}
          dir={dir}
          autoComplete={autoComplete}
          min={min}
          step={step}
          placeholder={placeholder}
          inputMode={inputMode ?? defaultInputMode(type, step)}
          enterKeyHint={enterKeyHint}
          maxLength={maxLength}
          // Emails and passwords must never be auto-capitalised on phones.
          autoCapitalize={autoCapitalize ?? (type === 'email' || isPassword ? 'none' : undefined)}
          spellCheck={type === 'email' || isPassword ? false : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          onWheel={type === 'number' ? (event) => event.currentTarget.blur() : undefined}
          aria-invalid={Boolean(error)}
          // A unit is read out with the field; icons have no text to read.
          aria-describedby={describedBy}
          className={cn(
            'h-11 min-w-0',
            fieldClass(Boolean(error)),
            Boolean(adornment) && 'rounded-s-none!',
            isPassword && 'pe-11'
          )}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((shown) => !shown)}
            aria-label={revealed ? t('common.hidePassword') : t('common.showPassword')}
            aria-pressed={revealed}
            className="absolute inset-y-0 end-0 flex w-11 items-center justify-center opacity-55 transition hover:text-ember hover:opacity-100"
          >
            {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </FieldShell>
  );
}

/** When a gathering's day is picked before its time: evenings are the norm. */
const DEFAULT_TIME = '18:00';

/**
 * The themed calendar for date fields, plus a time box beside it for
 * date-and-time fields. Values stay "YYYY-MM-DD" / "YYYY-MM-DDTHH:mm", the
 * strings the native inputs used, so forms and validators are unchanged.
 */
function DateControl({
  id,
  withTime,
  value,
  onChange,
  onBlur,
  min,
  error,
  describedBy,
}: {
  id: string;
  withTime: boolean;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  min?: string;
  error: boolean;
  describedBy: string;
}) {
  const day = value.slice(0, 10);
  const time = withTime ? value.slice(11, 16) : '';

  const picker = (
    <DatePicker
      id={id}
      value={day}
      min={min}
      onChange={(next) => onChange(withTime && next ? `${next}T${time || DEFAULT_TIME}` : next)}
      onBlur={onBlur}
      invalid={error}
      describedBy={describedBy}
      className={fieldClass(error)}
    />
  );
  if (!withTime) return picker;

  return (
    // Phones: the time goes under the date, so neither is squeezed.
    <div className="flex flex-col gap-2 sm:flex-row">
      {picker}
      <TimePicker
        id={`${id}-time`}
        disabled={!day}
        value={time}
        onChange={(next) => onChange(`${day}T${next}`)}
        onBlur={onBlur}
        invalid={error}
        className={cn('w-full sm:w-36', fieldClass(error))}
      />
    </div>
  );
}

export function FieldTextArea({
  id,
  label,
  hint,
  value,
  onChange,
  onBlur,
  error,
  dir,
  autoComplete,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  dir?: 'ltr' | 'rtl';
  autoComplete?: string;
}) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        dir={dir}
        autoComplete={autoComplete}
        rows={4}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={cn(hint && `${id}-hint`, `${id}-error`)}
        className={cn('min-h-28 resize-y py-2.5 leading-relaxed', fieldClass(Boolean(error)))}
      />
    </FieldShell>
  );
}

/** A native select with the browser arrow swapped for one that matches the theme. */
export function SelectControl({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...props} className={cn('appearance-none pe-9', className)}>
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-55"
      />
    </div>
  );
}

export function FieldSelect({
  id,
  label,
  hint,
  value,
  onChange,
  error,
  autoComplete,
  disabled,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoComplete?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <SelectControl
        id={id}
        autoComplete={autoComplete}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={cn(hint && `${id}-hint`, `${id}-error`)}
        className={cn(
          'h-11 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70',
          fieldClass(Boolean(error))
        )}
      >
        {children}
      </SelectControl>
    </FieldShell>
  );
}
