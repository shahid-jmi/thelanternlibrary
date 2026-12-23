import { useTranslation } from 'react-i18next';
import { Truck } from 'lucide-react';
import { usePublicSettings } from '@/app/queries/orders';
import { formatPrice } from '@/app/lib/format';

// Site-wide strip above the nav with the shop's standing delivery offer. It
// says the same thing on every page — the cart and checkout show how close a
// particular order is to free delivery. The threshold comes from the admin
// Settings; with no threshold set only the delivery line shows, which says
// "all over the world" only while delivery abroad is switched on.
export default function FreeDeliveryBanner() {
  const { t } = useTranslation();
  const { data: settings } = usePublicSettings();
  const threshold = settings?.freeDeliveryThreshold ?? null;
  // Only promise delivery abroad while the admin has it switched on.
  const reach = settings?.international.enabled ? t('banner.worldwide') : t('banner.india');

  return (
    <div className="bg-ember text-ember-foreground">
      <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-2 text-center text-xs sm:text-sm">
        <p className="flex items-center gap-2">
          <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
          {threshold !== null ? (
            <span>
              {t('banner.freeDeliveryAbove', { amount: formatPrice(threshold) })}
              {/* Phones keep just the offer, so the strip stays one line. */}
              <span className="hidden sm:inline">
                <span aria-hidden="true" className="mx-2 opacity-60">
                  ·
                </span>
                {reach}
              </span>
            </span>
          ) : (
            <span>{reach}</span>
          )}
        </p>
      </div>
    </div>
  );
}
