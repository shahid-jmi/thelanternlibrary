import { useTranslation } from 'react-i18next';
import { useCurrency } from '@/app/lib/currency';
import { cn } from '@/app/lib/cn';

/**
 * "≈ €15" beside a rupee price, while the shopper has picked another
 * currency. Nothing otherwise. Always secondary: the rupee price is the one
 * charged.
 */
export default function ApproxPrice({ inr, className }: { inr: number; className?: string }) {
  const { t } = useTranslation();
  const { formatApprox } = useCurrency();
  const approx = formatApprox(inr);
  if (!approx) return null;

  return (
    <span
      className={cn('whitespace-nowrap tabular-nums opacity-70', className)}
      title={t('currency.approxTitle')}
    >
      <span aria-hidden="true">≈ </span>
      <span className="sr-only">{t('currency.approximately')} </span>
      {approx}
    </span>
  );
}
