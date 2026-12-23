import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import LanternMark from '@/app/components/LanternMark';
import Reveal from '@/app/components/Reveal';
import { useGiftCardsOnSale } from '@/app/queries/orders';

/** A quiet strip under the keepsakes pointing to gift cards, shown only while they're on sale. */
export default function GiftCardBanner() {
  const { t } = useTranslation();
  if (!useGiftCardsOnSale()) return null;

  return (
    <section className="mx-auto max-w-5xl px-4 pb-4 pt-6 sm:px-6 sm:pt-10 lg:px-8">
      <Reveal>
        <div className="flex flex-col items-center gap-6 rounded-sm border border-border bg-card px-6 py-8 text-center sm:flex-row sm:gap-10 sm:px-10 sm:text-start">
          {/* A small drawn gift card. */}
          <div
            aria-hidden="true"
            className="flex h-24 w-40 shrink-0 -rotate-3 items-center justify-center rounded-md bg-ember p-1.5 text-ember-foreground shadow-[0_10px_24px_-10px_var(--vignette)] rtl:rotate-3"
          >
            <div className="flex h-full w-full items-center justify-center rounded-sm border border-ember-foreground/40">
              <LanternMark className="h-12 w-auto" />
            </div>
          </div>
          <div className="flex-1">
            <h3 className="text-2xl leading-snug tracking-tight">{t('giftCardBanner.title')}</h3>
            <p className="mt-2 italic leading-7 opacity-75">{t('giftCardBanner.text')}</p>
          </div>
          <Link
            to="/gift-cards"
            className="shrink-0 rounded-sm border border-[var(--button-border)] px-6 py-3 text-xs uppercase tracking-label transition hover:border-ember hover:text-ember"
          >
            {t('giftCardBanner.cta')}
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
