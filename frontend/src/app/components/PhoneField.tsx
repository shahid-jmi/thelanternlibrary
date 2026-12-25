import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import { FieldShell, fieldClass } from '@/app/components/FormField';
import {
  PHONE_HOME_COUNTRY,
  callingCode,
  flagEmoji,
  isPhoneCountry,
  joinPhone,
  phoneCountryOptions,
  splitPhone,
} from '@/app/lib/phone';
import type { CountryCode } from 'libphonenumber-js/max';

/**
 * A phone number with its country: a flag-and-code picker (every country,
 * India first) beside the number. The value is the whole number with its
 * code, "+91 98765 43210", or '' when blank. Kept out of FormField so only
 * pages with a phone load the numbering data.
 */
export default function PhoneField({
  id,
  label,
  hint,
  value,
  onChange,
  onBlur,
  error,
  defaultCountry,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  /**
   * The code a blank field starts on, e.g. the delivery country at checkout.
   * India when not given or not a country with a code.
   */
  defaultCountry?: string;
}) {
  const { t, i18n } = useTranslation();
  const fallback: CountryCode = isPhoneCountry(defaultCountry)
    ? defaultCountry
    : PHONE_HOME_COUNTRY;
  const [parts, setParts] = useState(() => splitPhone(value, fallback));
  const { country, national } = parts;
  const options = useMemo(() => phoneCountryOptions(i18n.language), [i18n.language]);

  // The value can change from outside (filled from the account or a saved
  // address, or cleared): show it, unless it's what this field just sent.
  const sent = useRef(value);
  useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    setParts(splitPhone(value, fallback));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the value moves
  }, [value]);

  // A blank field follows the form's country (the delivery country).
  useEffect(() => {
    setParts((current) => (current.national.trim() ? current : { ...current, country: fallback }));
  }, [fallback]);

  const send = (next: { country: CountryCode; national: string }) => {
    setParts(next);
    const joined = joinPhone(next.country, next.national);
    sent.current = joined;
    onChange(joined);
  };

  const typeNumber = (typed: string) => {
    // A whole number pasted or autofilled with its code ("+44 7911 123456")
    // picks its country.
    if (typed.trim().startsWith('+')) {
      const split = splitPhone(typed, country);
      if (split.national !== typed.trim()) {
        send(split);
        return;
      }
    }
    send({ country, national: typed });
  };

  const describedBy = cn(hint && `${id}-hint`, `${id}-error`);

  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      {/* Number order reads the same in Urdu: code, then number. */}
      <div dir="ltr" className="group/field relative flex">
        <div
          className={cn(
            'relative flex h-11 shrink-0 items-center gap-1.5 rounded-s-lg border border-e-0 bg-input-background ps-3 pe-2 text-sm transition',
            error ? 'border-destructive/70' : 'border-border',
            'focus-within:border-[color:var(--leaf)] focus-within:ring-3 focus-within:ring-[color:color-mix(in_srgb,var(--leaf)_20%,transparent)]'
          )}
        >
          <span aria-hidden="true" className="text-base leading-none">
            {flagEmoji(country)}
          </span>
          <span aria-hidden="true" className="tabular-nums">
            +{callingCode(country)}
          </span>
          <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 opacity-60" />
          <select
            aria-label={t('phone.countryCode')}
            value={country}
            onChange={(event) => send({ country: event.target.value as CountryCode, national })}
            onBlur={onBlur}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {options.map((option) => (
              <option key={option.code} value={option.code}>
                {`${flagEmoji(option.code)} ${option.name} (+${option.dial})`}
              </option>
            ))}
          </select>
        </div>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={national}
          onChange={(event) => typeNumber(event.target.value)}
          onBlur={onBlur}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn('h-11 min-w-0', fieldClass(Boolean(error)), 'rounded-s-none!')}
        />
      </div>
    </FieldShell>
  );
}
