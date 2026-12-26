import { useTranslation } from 'react-i18next';
import { formatPrice } from '@/app/lib/format';
import { isOnSale, percentOff } from '@/app/lib/pricing';
import { cn } from '@/app/lib/cn';
import ApproxPrice from '@/app/components/ApproxPrice';

/**
 * The price, and while on sale the crossed-out original beside it. The
 * caller's className styles the real price (size, colour); the original is
 * always smaller and faded so the real price stays the one you read. When
 * the shopper has picked another currency, "≈ €15" follows, smaller still:
 * the rupee price is the one charged.
 */
export default function PriceTag({
  price,
  compareAtPrice,
  className,
  showPercent = false,
  approx = true,
}: {
  price: number;
  compareAtPrice: number | null;
  className?: string;
  /** Add "25% off" (detail pages). */
  showPercent?: boolean;
  /** Add the approximate price in the shopper's currency (off in the admin). */
  approx?: boolean;
}) {
  const { t } = useTranslation();
  const onSale = isOnSale({ price, compareAtPrice });

  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={className}>
        {onSale && <span className="sr-only">{t('price.salePrice')} </span>}
        {formatPrice(price)}
      </span>
      {onSale && compareAtPrice !== null && (
        <>
          <s className="text-[0.75em] opacity-65">
            <span className="sr-only">{t('price.originalPrice')} </span>
            {formatPrice(compareAtPrice)}
          </s>
          {showPercent && (
            <span className="rounded-full bg-ember/12 px-2 py-0.5 text-xs uppercase tracking-[0.12em] text-ember">
              {t('price.percentOff', { percent: percentOff(price, compareAtPrice) })}
            </span>
          )}
        </>
      )}
      {approx && <ApproxPrice inr={price} className="text-xs sm:text-sm" />}
    </span>
  );
}

/** Corner label on a card's cover while the item is on sale. */
export function SaleBadge({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'absolute start-1.5 top-1.5 rounded-sm bg-destructive px-1.5 py-0.5 text-xs uppercase tracking-[0.12em] text-destructive-foreground shadow-sm sm:start-2 sm:top-2 sm:px-2 sm:py-1',
        className
      )}
    >
      {t('price.sale')}
    </span>
  );
}
