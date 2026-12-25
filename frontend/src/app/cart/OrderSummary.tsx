import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { OrderQuote } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';
import { useCurrency } from '@/app/lib/currency';
import { cn } from '@/app/lib/cn';
import FreeDeliveryProgress from '@/app/cart/FreeDeliveryProgress';
import GoldRule from '@/app/components/GoldRule';

/**
 * One figure: its label and amount. On the receipt a dotted leader runs
 * between them, as on a shop's printed slip.
 */
function Row({
  label,
  value,
  receipt,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  receipt: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex justify-between gap-3', receipt && 'items-baseline', className)}>
      <span className={cn(!className && 'opacity-75')}>{label}</span>
      {receipt && (
        <span aria-hidden="true" className="min-w-4 flex-1 border-b border-dotted border-border" />
      )}
      <span className="text-end tabular-nums">{value}</span>
    </div>
  );
}

/**
 * Subtotal / delivery / total box. Without a delivery state the charge
 * shows as "calculated at checkout".
 *
 * `receipt` (cart and checkout) sets it as the shop's printed slip: a cream
 * paper strip with a torn bottom edge, the shop's name at the head, dotted
 * leaders to each figure, a double rule over the total, and "Packed by hand"
 * at the foot. With `bare` too (inside checkout's phone panel) only the
 * figures take the receipt's leaders and rules; the panel is the paper.
 */
export default function OrderSummary({
  quote,
  loading,
  showItems = false,
  processingTime,
  bare = false,
  inCart = false,
  receipt = false,
}: {
  quote: OrderQuote | undefined;
  loading: boolean;
  showItems?: boolean;
  processingTime?: string;
  /** Just the figures, no box or heading (inside another panel). */
  bare?: boolean;
  /** The cart: the free-delivery bar, and delivery "calculated at checkout"
   *  (it's priced there, once the address in India or abroad is known). At
   *  checkout itself, delivery is "added once you enter your address". */
  inCart?: boolean;
  /** Set as a printed shop receipt (cart and checkout). */
  receipt?: boolean;
}) {
  const { t } = useTranslation();
  // The paper itself (strip, torn edge, head and foot); not inside a panel.
  const slip = receipt && !bare;
  // The receipt's rules are dashed, like a slip's perforations.
  const rule = receipt ? 'border-dashed border-border' : 'border-border';

  const summary = (
    <div
      className={cn(
        'text-sm',
        slip
          ? 'receipt-slip bg-card px-6 pb-9 pt-6'
          : !bare && 'rounded-sm border border-border bg-card p-5',
        loading && 'opacity-70'
      )}
    >
      {slip ? (
        <div className="mb-5 text-center">
          <p className="text-base [font-variant-caps:all-small-caps] tracking-caps">
            {t('cart.receiptShop')}
          </p>
          <p className="text-xs italic opacity-65">{t('site.location')}</p>
          <GoldRule className="my-3 max-w-[8rem]" />
          <h2 className="text-lg">{t('cart.summary')}</h2>
        </div>
      ) : (
        !bare && <h2 className="mb-4 text-lg">{t('cart.summary')}</h2>
      )}

      {showItems && quote && (
        <ul className={cn('mb-4 space-y-2 border-b pb-4', rule)}>
          {quote.lines.map((line) => (
            <li
              key={`${line.itemType}-${line.itemId}`}
              className={cn('flex justify-between gap-3', receipt && 'items-baseline')}
            >
              <span className={cn('min-w-0', line.problem && 'text-destructive line-through')}>
                {line.quantity} × {line.title}
              </span>
              {receipt && (
                <span
                  aria-hidden="true"
                  className="min-w-4 flex-1 border-b border-dotted border-border"
                />
              )}
              <span className="shrink-0 tabular-nums">{formatPrice(line.lineTotal)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2">
        <Row
          receipt={receipt}
          label={t('cart.subtotal')}
          value={quote ? formatPrice(quote.subtotal) : '—'}
        />
        {quote && quote.discount > 0 && (
          <Row
            receipt={receipt}
            className="text-ember"
            label={
              quote.coupon
                ? t('cart.discountWithCode', { code: quote.coupon.code })
                : t('cart.discount')
            }
            value={`−${formatPrice(quote.discount)}`}
          />
        )}
        <Row
          receipt={receipt}
          label={t(quote?.deliverySpeed === 'express' ? 'cart.deliveryExpress' : 'cart.delivery')}
          value={
            quote?.deliveryCharge === null || quote?.deliveryCharge === undefined
              ? t(inCart ? 'cart.deliveryAtCheckout' : 'cart.deliveryAfterAddress')
              : quote.deliveryCharge === 0
                ? t('cart.free')
                : formatPrice(quote.deliveryCharge)
          }
        />
        {quote && quote.giftWrapFee > 0 && (
          <Row receipt={receipt} label={t('gift.wrapRow')} value={formatPrice(quote.giftWrapFee)} />
        )}
        {quote && quote.giftCardAmount > 0 && (
          <Row
            receipt={receipt}
            className="text-ember"
            label={t('giftCard.row', { code: quote.giftCard?.code })}
            value={`−${formatPrice(quote.giftCardAmount)}`}
          />
        )}
        {quote && quote.codFee > 0 && (
          <Row receipt={receipt} label={t('cart.codFee')} value={formatPrice(quote.codFee)} />
        )}
        {inCart && quote ? (
          <FreeDeliveryProgress
            subtotal={quote.subtotal}
            remaining={quote.freeDeliveryRemaining}
            className="pt-1"
          />
        ) : quote?.freeDeliveryRemaining ? (
          <p className="text-xs text-ember">
            {t('cart.freeDeliveryHint', { amount: formatPrice(quote.freeDeliveryRemaining) })}
          </p>
        ) : null}
        <div
          className={cn(
            'flex items-baseline justify-between text-lg',
            receipt
              ? 'border-t-[3px] border-double border-border pt-3'
              : 'border-t border-border pt-3'
          )}
        >
          <span>{t('cart.total')}</span>
          <span className="text-ember tabular-nums">
            {quote ? formatPrice(quote.total ?? quote.subtotal - quote.discount) : '—'}
          </span>
        </div>
        {quote && <ApproxTotal inr={quote.total ?? quote.subtotal - quote.discount} />}
        {quote?.deliveryEstimate && (
          <p className="text-xs opacity-70">
            {t('cart.deliveryEstimate', { estimate: quote.deliveryEstimate })}
          </p>
        )}
        {processingTime && <p className="text-xs opacity-70">{processingTime}</p>}
      </div>

      {slip && (
        <p className={cn('mt-5 border-t pt-4 text-center text-xs italic opacity-70', rule)}>
          {t('hero.facts.packedByHand')}
        </p>
      )}
    </div>
  );

  // The torn edge is a mask, which would cut off a box-shadow, so the
  // receipt's shadow is a drop-shadow on a wrapper that follows the teeth.
  return slip ? (
    <div className="drop-shadow-[0_6px_14px_rgb(var(--shadow-ink)/calc(0.14*var(--shadow-k)))]">
      {summary}
    </div>
  ) : (
    summary
  );
}

/**
 * "About €151 — you pay ₹15,000; your bank converts." under the total, while
 * the shopper has picked another currency: the total itself stays in rupees,
 * as that is what is charged.
 */
function ApproxTotal({ inr }: { inr: number }) {
  const { t } = useTranslation();
  const { formatApprox } = useCurrency();
  const approx = formatApprox(inr);
  if (!approx) return null;
  return (
    <p className="text-end text-xs opacity-70">
      {t('currency.totalNote', { amount: approx, inr: formatPrice(inr) })}
    </p>
  );
}
