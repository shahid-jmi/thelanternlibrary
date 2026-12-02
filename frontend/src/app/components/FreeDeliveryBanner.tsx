import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Truck, X } from 'lucide-react';
import { useCart } from '@/app/cart/CartContext';
import { usePublicSettings } from '@/app/queries/orders';
import { formatPrice } from '@/app/lib/format';

const DISMISS_KEY = 'free-delivery-banner-dismissed';

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

// Site-wide strip above the nav that nudges towards the free-delivery
// threshold. The amount is worked out from the cart's own prices so it updates
// instantly as items are added; the server quote in the cart/checkout stays
// the source of truth for what is actually charged.
export default function FreeDeliveryBanner() {
  const { t } = useTranslation();
  const { lines } = useCart();
  const { data: settings } = usePublicSettings();
  const [dismissed, setDismissed] = useState(readDismissed);

  const threshold = settings?.freeDeliveryThreshold ?? null;
  if (dismissed || threshold === null) return null;

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const remaining = threshold - subtotal;

  const message =
    subtotal === 0
      ? t('banner.freeDeliveryAbove', { amount: formatPrice(threshold) })
      : remaining > 0
        ? t('cart.freeDeliveryHint', { amount: formatPrice(remaining) })
        : t('banner.freeDeliveryUnlocked');

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Storage blocked: the bar just comes back on the next page load.
    }
  };

  return (
    <div className="bg-ember text-ember-foreground">
      <div className="relative mx-auto flex max-w-7xl items-center justify-center px-10 py-2 text-center text-xs sm:text-sm">
        <p role="status" aria-live="polite" className="flex items-center gap-2">
          <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t('banner.dismiss')}
          className="absolute end-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full opacity-80 transition hover:bg-white/10 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
