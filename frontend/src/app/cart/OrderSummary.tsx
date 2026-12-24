import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { OrderQuote } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import DeliveryStatePicker from '@/app/cart/DeliveryStatePicker';
import FreeDeliveryProgress from '@/app/cart/FreeDeliveryProgress';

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
  deliveryPicker = false,
  receipt = false,
}: {
  quote: OrderQuote | undefined;
  loading: boolean;
  showItems?: boolean;
  processingTime?: string;
  /** Just the figures, no box or heading (inside another panel). */
  bare?: boolean;
  /** The cart: a "Deliver to" state picker and the free-delivery bar. */
  deliveryPicker?: boolean;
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
          <p className="text-base [font-variant-caps:all-small-caps] tracking-wider">
            {t('cart.receiptShop')}
          </p>
          <p className="text-xs italic opacity-65">{t('site.location')}</p>
          <div aria-hidden="true" className="mx-auto my-3 flex max-w-[8rem] items-center gap-2">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70" />
            <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/70" />
          </div>
          <h2 className="text-lg">{t('cart.summary')}</h2>
        </div>
      ) : (
        !bare && <h2 className="mb-4 text-lg">{t('cart.summary')}</h2>
      )}

      {deliveryPicker && <DeliveryStatePicker className={cn('mb-4 border-b pb-4', rule)} />}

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
              ? t(deliveryPicker ? 'cart.deliveryChooseState' : 'cart.deliveryAtCheckout')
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
        {deliveryPicker && quote ? (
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
    <div className="drop-shadow-[0_6px_14px_rgba(46,26,8,0.14)]">{summary}</div>
  ) : (
    summary
  );
}
