import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { currencyName, useCurrency } from '@/app/lib/currency';
import { cn } from '@/app/lib/cn';

/**
 * Picks the currency prices are also shown in. A native select: it is the
 * most usable picker on phones and with screen readers. Hidden until there
 * is a choice to make (delivery abroad on, rates loaded).
 */
export default function CurrencySelect({
  className,
  size = 'compact',
  showLabel = false,
}: {
  className?: string;
  /** compact: the header's 32–36px height; large: the phone menu and the converter. */
  size?: 'compact' | 'large';
  /** Show the "Currency" label above (otherwise it is for screen readers only). */
  showLabel?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { enabled, currency, setCurrency, currencies } = useCurrency();
  const id = useId();
  if (!enabled) return null;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className={showLabel ? 'text-sm opacity-75' : 'sr-only'}>
        {t('currency.label')}
      </label>
      <div className="relative">
        <select
          id={id}
          value={currency}
          onChange={(event) => setCurrency(event.target.value)}
          className={cn(
            'w-full cursor-pointer appearance-none rounded-sm pe-7 ps-2 transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/50',
            // In the header it is plain text, like the icons beside it; in
            // the phone menu and the converter it stays a boxed field.
            size === 'compact'
              ? 'h-8 bg-transparent text-[13px] tracking-[0.04em] opacity-80 hover:opacity-100 sm:h-9'
              : 'h-11 border border-border bg-card text-base'
          )}
        >
          {currencies.map((code) => (
            <option key={code} value={code} title={currencyName(code, i18n.language)}>
              {code}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute end-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-60"
        />
      </div>
    </div>
  );
}
