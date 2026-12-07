import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, Feather, Flower2, Mail, Mountain, Scroll } from 'lucide-react';
import Reveal from '@/app/components/Reveal';

/**
 * Two doors: the book shelves and the keepsake cabinet. Phones get a compact
 * pair of side-by-side tiles (eyebrow, title, button); larger screens add the
 * description and the row of icons.
 */
export default function LibraryCabinetBanner() {
  const { t } = useTranslation();

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <Reveal>
        <div className="grid grid-cols-2 overflow-hidden rounded-sm border border-border">
          <div className="dark flex flex-col items-start gap-3 bg-background px-4 py-6 text-foreground sm:gap-5 sm:px-12 sm:py-12">
            <p className="text-[10px] uppercase tracking-wide-lg text-accent">
              {t('cabinet.shelvesEyebrow')}
            </p>
            <h3 className="text-xl leading-snug tracking-tight sm:text-3xl">
              {t('cabinet.shelvesTitle')}
            </h3>
            <p className="hidden max-w-sm italic leading-7 opacity-75 sm:block">
              {t('cabinet.shelvesText')}
            </p>
            <div className="hidden gap-3 sm:flex">
              {[BookOpen, Feather, Scroll].map((Icon, index) => (
                <div
                  key={index}
                  className="flex h-16 w-14 items-center justify-center rounded-sm border border-border"
                >
                  <Icon className="h-5 w-5 text-accent" strokeWidth={1.25} />
                </div>
              ))}
            </div>
            <Link
              to="/catalog"
              className="mt-auto rounded-sm border border-[var(--button-border)] px-3 py-2.5 text-[11px] uppercase tracking-[0.12em] transition hover:border-accent hover:text-accent sm:mt-2 sm:px-6 sm:py-3 sm:text-xs sm:tracking-label"
            >
              {t('cabinet.shelvesCta')}
            </Link>
          </div>
          <div className="flex flex-col items-start gap-3 bg-ember px-4 py-6 text-ember-foreground sm:gap-5 sm:px-12 sm:py-12">
            <p className="text-[10px] uppercase tracking-wide-lg opacity-80">
              {t('cabinet.cabinetEyebrow')}
            </p>
            <h3 className="text-xl leading-snug tracking-tight sm:text-3xl">
              {t('cabinet.cabinetTitle')}
            </h3>
            <p className="hidden max-w-sm italic leading-7 opacity-85 sm:block">
              {t('cabinet.cabinetText')}
            </p>
            <div className="hidden gap-3 sm:flex">
              {[Mail, Flower2, Mountain].map((Icon, index) => (
                <div
                  key={index}
                  className="flex h-16 w-14 items-center justify-center rounded-sm border border-ember-foreground/40"
                >
                  <Icon className="h-5 w-5" strokeWidth={1.25} />
                </div>
              ))}
            </div>
            <a
              href="#offer"
              className="mt-auto rounded-sm border border-ember-foreground/60 px-3 py-2.5 text-[11px] uppercase tracking-[0.12em] transition hover:bg-[rgba(0,0,0,0.12)] sm:mt-2 sm:px-6 sm:py-3 sm:text-xs sm:tracking-label"
            >
              {t('cabinet.cabinetCta')}
            </a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
