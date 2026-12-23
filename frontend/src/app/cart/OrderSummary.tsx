import { useTranslation } from 'react-i18next';
import type { OrderQuote } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import DeliveryStatePicker from '@/app/cart/DeliveryStatePicker';
import FreeDeliveryProgress from '@/app/cart/FreeDeliveryProgress';

/**
 * Subtotal / delivery / total box. Without a delivery state the charge
 * shows as "calculated at checkout".
 */
export default function OrderSummary({
  quote,
  loading,
  showItems = false,
  processingTime,
  bare = false,
  deliveryPicker = false,
}: {
  quote: OrderQuote | undefined;
  loading: boolean;
  showItems?: boolean;
  processingTime?: string;
  /** Just the figures, no box or heading (inside another panel). */
  bare?: boolean;
  /** The cart: a "Deliver to" state picker and the free-delivery bar. */
  deliveryPicker?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div
      className={cn(
        'text-sm',
        !bare && 'rounded-sm border border-border bg-card p-5',
        loading && 'opacity-70'
      )}
    >
      {!bare && <h2 className="mb-4 text-lg">{t('cart.summary')}</h2>}

      {deliveryPicker && <DeliveryStatePicker className="mb-4 border-b border-border pb-4" />}

      {showItems && quote && (
        <ul className="mb-4 space-y-2 border-b border-border pb-4">
          {quote.lines.map((line) => (
            <li key={`${line.itemType}-${line.itemId}`} className="flex justify-between gap-3">
              <span className={cn(line.problem && 'text-destructive line-through')}>
                {line.quantity} × {line.title}
              </span>
              <span className="shrink-0">{formatPrice(line.lineTotal)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2">
        <div className="flex justify-between">
          <span className="opacity-75">{t('cart.subtotal')}</span>
          <span>{quote ? formatPrice(quote.subtotal) : '—'}</span>
        </div>
        {quote && quote.discount > 0 && (
          <div className="flex justify-between gap-3 text-ember">
            <span>
              {quote.coupon
                ? t('cart.discountWithCode', { code: quote.coupon.code })
                : t('cart.discount')}
            </span>
            <span>−{formatPrice(quote.discount)}</span>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <span className="opacity-75">
            {t(quote?.deliverySpeed === 'express' ? 'cart.deliveryExpress' : 'cart.delivery')}
          </span>
          <span className="text-right">
            {quote?.deliveryCharge === null || quote?.deliveryCharge === undefined
              ? t(deliveryPicker ? 'cart.deliveryChooseState' : 'cart.deliveryAtCheckout')
              : quote.deliveryCharge === 0
                ? t('cart.free')
                : formatPrice(quote.deliveryCharge)}
          </span>
        </div>
        {quote && quote.giftWrapFee > 0 && (
          <div className="flex justify-between gap-3">
            <span className="opacity-75">{t('gift.wrapRow')}</span>
            <span>{formatPrice(quote.giftWrapFee)}</span>
          </div>
        )}
        {quote && quote.giftCardAmount > 0 && (
          <div className="flex justify-between gap-3 text-ember">
            <span>{t('giftCard.row', { code: quote.giftCard?.code })}</span>
            <span>−{formatPrice(quote.giftCardAmount)}</span>
          </div>
        )}
        {quote && quote.codFee > 0 && (
          <div className="flex justify-between gap-3">
            <span className="opacity-75">{t('cart.codFee')}</span>
            <span>{formatPrice(quote.codFee)}</span>
          </div>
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
        <div className="flex items-baseline justify-between border-t border-border pt-3 text-lg">
          <span>{t('cart.total')}</span>
          <span className="text-ember">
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
    </div>
  );
}
