import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, TicketPercent, X } from 'lucide-react';
import type { OrderQuote } from '@/app/api/types';
import { fieldClass } from '@/app/components/FormField';
import { Button } from '@/app/components/ui';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';

/**
 * "Have a code?" at checkout. The page keeps the applied code and re-prices
 * the cart with it; this shows whether it worked (and what it saved) or why
 * it didn't, straight from the server's quote.
 */
export default function CouponField({
  appliedCode,
  onApply,
  quote,
  loading,
  className,
}: {
  appliedCode: string;
  onApply: (code: string) => void;
  quote: OrderQuote | undefined;
  loading: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(appliedCode);
  // The quote may still be for the previous code while the new one loads.
  const coupon = appliedCode && quote?.coupon?.code === appliedCode ? quote.coupon : null;
  const problem = appliedCode && !loading && !coupon ? quote?.couponError : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onApply(draft.trim().toUpperCase());
  };

  const remove = () => {
    setDraft('');
    onApply('');
  };

  if (coupon) {
    return (
      <div
        className={cn(
          'flex items-start gap-3 rounded-sm border border-ember/40 bg-ember/5 p-3 text-sm',
          className
        )}
      >
        <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ember" />
        <div className="min-w-0 flex-1" role="status">
          <p>
            {t('coupon.applied', { code: coupon.code })}
            {quote && quote.discount > 0 && (
              <span className="text-ember"> · −{formatPrice(quote.discount)}</span>
            )}
          </p>
          {coupon.description && <p className="text-xs opacity-70">{coupon.description}</p>}
        </div>
        <button
          type="button"
          onClick={remove}
          aria-label={t('coupon.remove')}
          className="-m-1 rounded-sm p-1 opacity-70 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={className}>
      <label htmlFor="coupon-code" className="mb-1.5 flex items-center gap-2 text-sm">
        <TicketPercent aria-hidden="true" className="h-4 w-4 text-ember" />
        {t('coupon.label')}
      </label>
      <div className="flex gap-2">
        <input
          id="coupon-code"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          dir="ltr"
          maxLength={30}
          placeholder={t('coupon.placeholder')}
          aria-invalid={Boolean(problem)}
          aria-describedby={problem ? 'coupon-error' : undefined}
          className={cn('h-10 min-w-0 flex-1 text-sm uppercase', fieldClass(Boolean(problem)))}
        />
        <Button
          type="submit"
          variant="outline"
          disabled={!draft.trim()}
          loading={loading && Boolean(appliedCode)}
        >
          {t('coupon.apply')}
        </Button>
      </div>
      {problem && (
        <p id="coupon-error" role="alert" className="mt-1.5 text-xs text-destructive">
          {problem}
        </p>
      )}
    </form>
  );
}
