import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Gift, X } from 'lucide-react';
import type { OrderQuote } from '@/app/api/types';
import { fieldClass } from '@/app/components/FormField';
import { Button } from '@/app/components/ui';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';

/**
 * "Have a gift card?" at checkout. Like the coupon box: the page keeps the
 * code and re-prices the cart; this shows what the card covers, or why not.
 */
export default function GiftCardField({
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
  const card = appliedCode && quote?.giftCard ? quote.giftCard : null;
  const problem = appliedCode && !loading && !card ? quote?.giftCardError : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onApply(draft.trim());
  };
  const remove = () => {
    setDraft('');
    onApply('');
  };

  if (card) {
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
            {t('giftCard.applied', { code: card.code })}
            <span className="text-ember"> · −{formatPrice(card.applied)}</span>
          </p>
          <p className="text-xs opacity-70">
            {t('giftCard.leftAfter', { amount: formatPrice(card.balance - card.applied) })}
          </p>
        </div>
        <button
          type="button"
          onClick={remove}
          aria-label={t('giftCard.remove')}
          className="-m-1 rounded-sm p-1 opacity-70 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={className}>
      <label htmlFor="gift-card-code" className="mb-1.5 flex items-center gap-2 text-sm">
        <Gift aria-hidden="true" className="h-4 w-4 text-ember" />
        {t('giftCard.label')}
      </label>
      <div className="flex gap-2">
        <input
          id="gift-card-code"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          dir="ltr"
          maxLength={30}
          placeholder="GIFT-XXXX-XXXX"
          aria-invalid={Boolean(problem)}
          aria-describedby={problem ? 'gift-card-error' : undefined}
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
        <p id="gift-card-error" role="alert" className="mt-1.5 text-xs text-destructive">
          {problem}
        </p>
      )}
    </form>
  );
}
