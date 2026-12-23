import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import Reveal from '@/app/components/Reveal';
import { useGiftCardsOnSale } from '@/app/queries/orders';

/**
 * Gift cards as a full-width ember band: a block of real colour between the
 * paper sections instead of another framed card. Shown only while they're
 * on sale.
 */
export default function GiftCardBanner() {
  const { t } = useTranslation();
  if (!useGiftCardsOnSale()) return null;

  return (
    <section className="my-12 bg-ember text-ember-foreground sm:my-16">
      <Reveal>
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-12 sm:flex-row sm:items-center sm:justify-between sm:gap-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-3xl leading-tight sm:text-4xl">{t('giftCardBanner.title')}</h2>
            <p className="mt-3 text-pretty text-lg leading-8 opacity-90">
              {t('giftCardBanner.text')}
            </p>
          </div>
          {/* On the ember band the button is the paper colour, so it still reads as the action. */}
          <Link
            to="/gift-cards"
            className="shrink-0 rounded-sm bg-ember-foreground px-8 py-4 text-lg text-ember transition hover:brightness-95"
          >
            {t('giftCardBanner.cta')}
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
