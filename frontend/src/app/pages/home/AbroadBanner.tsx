import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Globe2 } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import { usePublicSettings } from '@/app/queries/orders';

/**
 * One slim card pointing readers abroad to /delivery-abroad, where the zones,
 * charges, currencies and customs are spelled out. Kept small on purpose:
 * most visitors are in India. Shown only while delivery abroad is on.
 */
export default function AbroadBanner() {
  const { t } = useTranslation();
  const { data: settings } = usePublicSettings();
  if (!settings?.international.enabled) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6 sm:pb-20 lg:px-8">
      <Reveal>
        <Link
          to="/delivery-abroad"
          className="group flex flex-col gap-4 rounded-lg border border-border bg-card px-5 py-5 transition hover:border-ember sm:flex-row sm:items-center sm:gap-6 sm:px-7"
        >
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ember/40 text-ember"
          >
            <Globe2 className="h-5 w-5 stroke-[1.5]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xl tracking-tight">{t('abroadBanner.title')}</span>
            <span className="mt-1 block text-sm leading-6 opacity-75">
              {t('abroadBanner.text')}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-2 text-ember">
            {t('abroadBanner.cta')}
            <ArrowRight
              aria-hidden="true"
              className="h-4 w-4 transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
            />
          </span>
        </Link>
      </Reveal>
    </section>
  );
}
