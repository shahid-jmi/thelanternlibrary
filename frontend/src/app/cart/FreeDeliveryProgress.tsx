import { useTranslation } from 'react-i18next';
import { Truck } from 'lucide-react';
import { formatPrice } from '@/app/lib/format';
import { usePublicSettings } from '@/app/queries/orders';

/**
 * A bar that fills towards free delivery as items are added, then a "ships
 * free" note once it's reached. Nothing shows when the shop has no threshold.
 */
export default function FreeDeliveryProgress({
  subtotal,
  remaining,
  className,
}: {
  subtotal: number;
  /** The server's figure, when a quote has one. */
  remaining?: number | null;
  className?: string;
}) {
  const { t } = useTranslation();
  const threshold = usePublicSettings().data?.freeDeliveryThreshold ?? null;
  if (threshold === null || threshold <= 0) return null;

  return (
    <div className={className}>
      <p className="flex items-center gap-1.5 text-xs opacity-80">
        <Truck aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-accent" />
        {subtotal >= threshold
          ? t('cart.freeDeliveryUnlocked')
          : t('cart.freeDeliveryHint', {
              amount: formatPrice(remaining || threshold - subtotal),
            })}
      </p>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-border/70"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={threshold}
        aria-valuenow={Math.min(subtotal, threshold)}
        aria-label={t('cart.freeDeliveryProgress')}
      >
        <div
          className="h-full rounded-full bg-ember transition-[width] duration-500"
          style={{ width: `${Math.min(100, (subtotal / threshold) * 100)}%` }}
        />
      </div>
    </div>
  );
}
