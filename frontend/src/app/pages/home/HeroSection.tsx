import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MessageCircle, ShoppingBag, Sparkles, Truck } from 'lucide-react';
import ImageTile from '@/app/components/ImageTile';
import LanternMark from '@/app/components/LanternMark';
import Reveal from '@/app/components/Reveal';

export default function HeroSection() {
  const { t } = useTranslation();

  return (
    <section className="mx-auto grid max-w-6xl items-center gap-7 px-4 py-8 sm:gap-10 sm:px-6 sm:py-14 md:py-20 lg:grid-cols-[45fr_55fr] lg:gap-16 lg:px-8">
      <Reveal>
        <ImageTile
          className="aspect-[16/10] w-full sm:aspect-[4/3] lg:aspect-[4/5]"
          src="https://images.pexels.com/photos/28463826/pexels-photo-28463826/free-photo-of-cozy-library-aisle-with-warm-lighting.jpeg?cs=tinysrgb&w=1200"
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
      </Reveal>
      <Reveal delay={120}>
        <div className="text-center lg:text-start">
          <p className="mb-3 text-[10px] uppercase tracking-widest text-accent sm:mb-5">
            {t('hero.eyebrow', { location: t('site.location') })}
          </p>
          <h1 className="mb-4 text-4xl leading-tight tracking-normal sm:mb-6 sm:text-6xl">
            The Lantern <span className="italic text-accent">Library</span>
          </h1>
          <p className="mb-2 text-xs uppercase tracking-label text-ember sm:mb-3">
            {t('site.tagline')}
          </p>
          <p className="mb-5 text-sm italic tracking-normal opacity-75 sm:mb-8">
            {t('hero.subtitle')}
          </p>
          <p className="mx-auto mb-7 max-w-xl text-base leading-7 opacity-85 sm:mb-10 sm:text-lg sm:leading-8 lg:mx-0">
            {t('hero.intro')}
          </p>
          {/* Phones: two equal buttons side by side. */}
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:justify-center sm:gap-4 lg:justify-start">
            <Link
              to="/catalog"
              className="flex items-center justify-center rounded-sm bg-ember px-3 py-3.5 text-center text-xs uppercase tracking-[0.12em] text-ember-foreground transition hover:brightness-110 sm:px-8 sm:tracking-label"
            >
              {t('hero.browse')}
            </Link>
            <a
              href="#offer"
              className="flex items-center justify-center rounded-sm border border-[var(--button-border)] px-3 py-3.5 text-center text-xs uppercase tracking-[0.12em] transition hover:border-ember hover:text-ember sm:px-8 sm:tracking-label"
            >
              {t('hero.browseKeepsakes')}
            </a>
          </div>
          <a
            href="#contact"
            className="mt-5 inline-flex items-center gap-2 text-xs uppercase tracking-label opacity-70 transition hover:text-ember hover:opacity-100"
          >
            <MessageCircle className="h-4 w-4" />
            {t('hero.orderDirectly')}
          </a>
          {/* Phones: three icons in a row with short labels under them. */}
          <div className="mt-7 grid grid-cols-3 gap-2 border-y border-border/60 py-4 text-[10px] uppercase leading-snug tracking-[0.12em] opacity-75 sm:mt-8 sm:flex sm:flex-wrap sm:justify-center sm:gap-x-6 sm:gap-y-3 sm:border-0 sm:py-0 sm:text-xs sm:tracking-label sm:opacity-70 lg:justify-start">
            {[
              { icon: Truck, label: t('hero.delivery') },
              { icon: ShoppingBag, label: t('hero.whatsapp') },
              { icon: Sparkles, label: t('hero.handpicked') },
            ].map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="flex flex-col items-center gap-1.5 text-center sm:inline-flex sm:flex-row sm:gap-2"
              >
                <Icon className="h-4 w-4 text-accent" strokeWidth={1.5} />
                {label}
              </span>
            ))}
          </div>
          <p className="mt-6 text-[10px] uppercase tracking-wide-lg opacity-55 sm:mt-10">
            {t('site.established')}
          </p>
        </div>
      </Reveal>
    </section>
  );
}
