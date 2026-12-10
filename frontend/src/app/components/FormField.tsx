import { useState, type HTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ChevronDown, Eye, EyeOff } from 'lucide-react';
import { cn } from '@/app/lib/cn';

/**
 * Shared look for every text field, select and textarea: a soft inset well
 * that warms on hover and lifts to the card colour with an ember ring on
 * focus. Exported so one-off inputs (search boxes) can match.
 */
export const fieldClass = (hasError: boolean) =>
  cn(
    'w-full rounded-sm border bg-input-background px-3 text-[15px] shadow-[inset_0_1px_2px_rgba(46,26,8,0.06)] outline-none transition placeholder:italic placeholder:opacity-50 focus:bg-card',
    hasError
      ? 'border-destructive/70 focus:ring-2 focus:ring-destructive/20'
      : 'border-border hover:border-[var(--button-border)] focus:border-ember focus:ring-2 focus:ring-ember/20'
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

function FieldShell({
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
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm tracking-[0.01em] opacity-85">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs italic opacity-60">{hint}</p>}
      {/* Always rendered (and announced by aria-describedby) so the layout
          doesn't jump when an error appears. */}
      <p
        id={`${id}-error`}
        className={cn(
          'mt-1.5 flex min-h-4 items-center gap-1 text-xs text-destructive transition-opacity',
          error ? 'opacity-100' : 'opacity-0'
        )}
      >
        {error && <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
        {error || ' '}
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
}: {
  id: string;
  label: string;
  hint?: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'datetime-local';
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
}) {
  const { t } = useTranslation();
  const isPassword = type === 'password';
  const [revealed, setRevealed] = useState(false);

  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="relative">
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
          aria-describedby={`${id}-error`}
          className={cn('h-11', fieldClass(Boolean(error)), isPassword && 'pe-11')}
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
        aria-describedby={`${id}-error`}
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
        aria-describedby={`${id}-error`}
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
