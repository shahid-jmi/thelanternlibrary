import { useTranslation } from 'react-i18next';
import { Truck } from 'lucide-react';
import { useCart } from '@/app/cart/CartContext';
import { usePublicSettings } from '@/app/queries/orders';
import { formatPrice } from '@/app/lib/format';

// Site-wide strip above the nav that nudges towards the free-delivery
// threshold. It is permanent (not dismissible). The amount is worked out from
// the cart's own prices so it updates instantly as items are added; the server
// quote in the cart/checkout stays the source of truth for what is charged.
export default function FreeDeliveryBanner() {
  const { t } = useTranslation();
  const { lines } = useCart();
  const { data: settings } = usePublicSettings();

  const threshold = settings?.freeDeliveryThreshold ?? null;
  if (threshold === null) return null;

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const remaining = threshold - subtotal;

  const message =
    subtotal === 0
      ? t('banner.freeDeliveryAbove', { amount: formatPrice(threshold) })
      : remaining > 0
        ? t('cart.freeDeliveryHint', { amount: formatPrice(remaining) })
        : t('banner.freeDeliveryUnlocked');

  return (
    <div className="bg-ember text-ember-foreground">
      <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-2 text-center text-xs sm:text-sm">
        <p role="status" aria-live="polite" className="flex items-center gap-2">
          <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </p>
      </div>
    </div>
  );
}
