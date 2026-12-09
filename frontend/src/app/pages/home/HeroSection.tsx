import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MessageCircle, ShoppingBag, Sparkles, Truck } from 'lucide-react';
import ImageTile from '@/app/components/ImageTile';
import LanternMark from '@/app/components/LanternMark';
import Reveal from '@/app/components/Reveal';
import heroPhoto from '@/assets/images/hero/lantern-corner.webp';

/** Hairline rule with a small diamond at its inner end, used to frame short lines. */
function Ornament({ flip = false }: { flip?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex flex-1 items-center gap-1.5 ${flip ? 'flex-row-reverse' : ''}`}
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70 rtl:bg-gradient-to-l" />
      <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
    </span>
  );
}

export default function HeroSection() {
  const { t } = useTranslation();

  const promises = [
    { icon: Truck, label: t('hero.delivery') },
    { icon: ShoppingBag, label: t('hero.secureCheckout') },
    { icon: Sparkles, label: t('hero.handpicked') },
  ];

  return (
    <section className="relative isolate overflow-hidden">
      {/* Soft lantern glow behind the photo. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -z-10 h-[42rem] w-[42rem] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl start-[22%] top-1/2 rtl:translate-x-1/2"
        style={{ background: 'radial-gradient(circle, var(--gold) 0%, transparent 62%)', opacity: 0.16 }}
      />

      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 sm:gap-12 sm:px-6 sm:py-16 md:py-20 lg:grid-cols-[44fr_56fr] lg:gap-20 lg:px-8">
        {/* Photo, mounted like a framed print with its caption underneath. */}
        <Reveal>
          <figure className="mx-auto w-full max-w-[20rem] sm:max-w-sm lg:max-w-none">
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute inset-0 translate-x-3 translate-y-3 rounded-sm border border-gold/50 sm:translate-x-4 sm:translate-y-4 rtl:-translate-x-3 sm:rtl:-translate-x-4"
              />
              <div className="relative rounded-sm bg-card p-2 shadow-[0_18px_40px_-18px_var(--vignette)] sm:p-2.5">
                <ImageTile
                  className="aspect-[4/5] w-full"
                  src={heroPhoto}
                  objectPosition="50% 55%"
                  alt={t('hero.imageAlt')}
                  placeholder={
                    <div className="flex flex-col items-center gap-6 text-tile-foreground">
                      <LanternMark className="h-32 w-auto sm:h-40" />
                      <span className="text-[9px] uppercase tracking-loose opacity-70">
                        {t('hero.placeholder')}
                      </span>
                    </div>
                  }
                />
              </div>
            </div>
            <figcaption className="mt-6 text-center text-sm italic tracking-normal opacity-60 sm:mt-7">
              {t('hero.placeholder')}
            </figcaption>
          </figure>
        </Reveal>

        <Reveal delay={120}>
          <div className="mx-auto max-w-xl text-center lg:mx-0 lg:text-start">
            {/* Eyebrow */}
            <p className="mb-5 flex items-center justify-center gap-3 text-[10px] uppercase tracking-widest text-accent sm:mb-6 lg:justify-start">
              <span aria-hidden="true" className="hidden h-px w-10 bg-gold/70 lg:block" />
              {t('hero.eyebrow', { location: t('site.location') })}
            </p>

            {/* Title */}
            <h1 className="text-5xl leading-[1.02] tracking-tight sm:text-7xl">
              The Lantern
              <span className="mt-1 block italic text-accent sm:mt-2">Library</span>
            </h1>

            {/* Tagline, set between ornaments as the hero's centrepiece. */}
            <div className="mx-auto mt-7 flex max-w-md items-center gap-4 sm:mt-9 lg:mx-0">
              <Ornament />
              <p className="shrink-0 text-xs uppercase tracking-wider text-ember sm:text-sm">
                {t('site.tagline')}
              </p>
              <Ornament flip />
            </div>
            <p className="mt-3 text-lg italic tracking-normal opacity-75 sm:text-xl lg:max-w-md lg:text-center">
              {t('hero.subtitle')}
            </p>

            {/* Intro */}
            <p className="mx-auto mt-7 max-w-[34rem] text-base leading-7 opacity-85 sm:mt-9 sm:text-lg sm:leading-8 lg:mx-0">
              {t('hero.intro')}
            </p>

            {/* Actions */}
            <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-4 lg:justify-start">
              <Link
                to="/catalog"
                className="flex items-center justify-center rounded-sm bg-ember px-3 py-3.5 text-center text-xs uppercase tracking-[0.12em] text-ember-foreground shadow-[0_10px_24px_-12px_var(--ember)] transition hover:-translate-y-px hover:brightness-110 sm:px-8 sm:tracking-label"
              >
                {t('hero.browse')}
              </Link>
              <a
                href="#offer"
                className="flex items-center justify-center rounded-sm border border-[var(--button-border)] px-3 py-3.5 text-center text-xs uppercase tracking-[0.12em] transition hover:border-ember hover:text-ember sm:px-8 sm:tracking-label"
              >
                {t('hero.browseKeepsakes')}
              </a>
              <a
                href="#contact"
                className="col-span-2 mt-1 inline-flex items-center justify-center gap-2 text-xs uppercase tracking-label opacity-70 underline-offset-[6px] transition hover:text-ember hover:underline hover:opacity-100 sm:col-span-1 sm:mt-0 sm:ms-2"
              >
                <MessageCircle className="h-4 w-4" strokeWidth={1.5} />
                {t('hero.orderDirectly')}
              </a>
            </div>

            {/* Promises: one quiet strip with hairline dividers. */}
            <ul className="mt-10 grid grid-cols-3 divide-x divide-border/60 border-y border-border/60 py-4 sm:mt-12 rtl:divide-x-reverse">
              {promises.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="flex flex-col items-center gap-2 px-2 text-center text-[10px] uppercase leading-snug tracking-[0.12em] opacity-80 sm:text-[11px] sm:tracking-label"
                >
                  <Icon className="h-[18px] w-[18px] text-accent" strokeWidth={1.25} />
                  {label}
                </li>
              ))}
            </ul>

            {/* Closing flourish */}
            <p className="mt-7 flex items-center justify-center gap-3 text-[10px] uppercase tracking-wide-lg opacity-55 sm:mt-8 lg:justify-start">
              <LanternMark className="h-4 w-auto opacity-80" />
              {t('site.established')}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
