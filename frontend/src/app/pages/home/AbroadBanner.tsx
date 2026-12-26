import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import Postmark from '@/app/components/Postmark';
import { usePublicSettings } from '@/app/queries/orders';

/**
 * Readers abroad, pointed to /delivery-abroad: a slim airmail envelope (the
 * red-and-blue striped edge), franked with a Srinagar postmark and a
 * "By air mail" label. Kept to one row on wide screens: most visitors are in
 * India. Shown only while delivery abroad is on.
 */
export default function AbroadBanner() {
  const { t } = useTranslation();
  const { data: settings } = usePublicSettings();
  if (!settings?.international.enabled) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6 sm:pb-20 lg:px-8">
      <Reveal>
        <div className="airmail-edge rounded-sm shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k))),0_12px_26px_-10px_rgb(var(--shadow-ink)/calc(0.22*var(--shadow-k)))]">
          <div className="flex flex-col gap-5 px-5 py-6 sm:flex-row sm:items-center sm:gap-7 sm:px-8">
            <Postmark
              place={t('abroad.postmark')}
              className="hidden h-20 w-20 text-ember/70 sm:block"
            />
            <div className="min-w-0 flex-1">
              {/* The blue "by air mail" label stuck on every airmail letter. */}
              <span className="inline-block rounded-[2px] border border-lake/60 px-2 py-0.5 text-xs uppercase tracking-[0.18em] text-lake">
                {t('abroadBanner.byAirMail')}
              </span>
              <h2 className="mt-2 text-2xl tracking-tight sm:text-3xl">
                {t('abroadBanner.title')}
              </h2>
              <p className="mt-1.5 max-w-2xl text-pretty leading-7 opacity-80">
                {t('abroadBanner.text')}
              </p>
            </div>
            <Link
              to="/delivery-abroad"
              className="group inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-sm bg-ember px-6 py-3 text-ember-foreground transition hover:brightness-110 sm:self-center"
            >
              {t('abroadBanner.cta')}
              <ArrowRight
                aria-hidden="true"
                className="h-4 w-4 transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
              />
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
