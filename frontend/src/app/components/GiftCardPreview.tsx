import { useTranslation } from 'react-i18next';
import ChinarLeaf from '@/app/components/ChinarLeaf';
import { Logo } from '@/app/components/Logo';
import { formatPrice } from '@/app/lib/format';

/**
 * A drawn gift card that fills in as the buyer types. Decorative: it only
 * repeats the form, so screen readers skip it.
 */
export default function GiftCardPreview({
  amount,
  recipientName = '',
}: {
  /** Null while no valid amount is chosen. */
  amount: number | null;
  recipientName?: string;
}) {
  const { t } = useTranslation();
  const name = recipientName.trim();

  return (
    <div
      aria-hidden="true"
      className="relative isolate aspect-[8/5] w-full overflow-hidden rounded-lg p-2.5 text-start text-[#fbf3e4] shadow-[0_2px_4px_var(--vignette),0_22px_44px_-16px_rgb(var(--shadow-ink)/calc(0.5*var(--shadow-k)))]"
      // Fixed card colours (the light theme's rust and cream), so the card
      // looks the same printed object in both themes: the dark theme's rust
      // is lighter and takes dark text, which this gradient can't carry.
      style={{
        background: 'linear-gradient(135deg, #7a2418, color-mix(in srgb, #7a2418 72%, #000))',
      }}
    >
      <ChinarLeaf className="absolute -bottom-[30%] -end-[16%] -z-10 w-[72%] -rotate-[16deg] opacity-25 rtl:rotate-[16deg]" />
      <div className="flex h-full flex-col justify-between rounded-md border border-[#fbf3e4]/35 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          {/* The shop's own logo, in the card's cream. */}
          <Logo ink="bg-current" className="h-11! sm:h-12!" />
          <span className="text-[12px] uppercase tracking-label opacity-80">
            {t('giftCardShop.preview.label')}
          </span>
        </div>
        <div>
          <p className="text-4xl leading-none tabular-nums sm:text-5xl">
            {amount === null ? '₹ —' : formatPrice(amount)}
          </p>
          {/* Room on all sides: truncate clips, and Urdu strokes overhang. */}
          <p className="-mx-3 -mb-2 mt-0.5 truncate px-3 text-base leading-[2.6] italic opacity-90">
            {name
              ? t('giftCardShop.preview.for', { name })
              : t('giftCardShop.preview.forPlaceholder')}
          </p>
        </div>
      </div>
    </div>
  );
}
