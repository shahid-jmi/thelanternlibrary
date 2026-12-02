import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MessageCircle } from 'lucide-react';
import ImageTile from '@/app/components/ImageTile';
import LanternMark from '@/app/components/LanternMark';
import Reveal from '@/app/components/Reveal';
import Divider from '@/app/components/Divider';
import { BotanicalCorner } from '@/app/components/Botanicals';
import { Eyebrow } from '@/app/components/ui';
import { WHATSAPP_URL } from '@/app/lib/site';
import { useCategories } from '@/app/queries/categories';
import GallerySection from './about/GallerySection';

// Stand-ins until the shop's own photography is ready — swap for real shots of
// the reading room and the stall when available.
const HERO_MAIN_IMAGE =
  'https://images.pexels.com/photos/16390238/pexels-photo-16390238/free-photo-of-a-book-store-with-books-and-lamps-on-the-shelves.jpeg?cs=tinysrgb&w=1200';
const HERO_INSET_IMAGE =
  'https://images.pexels.com/photos/20228246/pexels-photo-20228246/free-photo-of-cup-with-tea-next-to-a-stack-of-books.jpeg?cs=tinysrgb&w=800';

const PRINCIPLES = ['handpicked', 'conversation', 'keepsakes'] as const;
const NUMERALS = ['i', 'ii', 'iii'];

/** EB Garamond's true small capitals, for running heads and labels. */
const SMALL_CAPS = '[font-variant-caps:all-small-caps] tracking-wider';

export default function AboutPage() {
  return (
    <main className="overflow-x-clip">
      <Opening />
      <QuoteBand />
      <GallerySection />
      <Principles />
      <Closing />
    </main>
  );
}

function Opening() {
  const { t, i18n } = useTranslation();
  const { data: categories } = useCategories(i18n.language);
  // Prefer one of the shop's own keepsake photos for the small print; only
  // uploaded covers have a storage key (the rest are the placeholder image).
  const keepsake = categories?.find((category) => category.coverImage.key);

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pb-28 lg:pt-14">
      {/* Running head, as at the top of a printed page. */}
      <Reveal>
        <div className={`mb-12 flex items-center gap-4 text-sm opacity-70 ${SMALL_CAPS}`}>
          <span>{t('aboutPage.runningHead')}</span>
          <span className="h-px flex-1 bg-border" aria-hidden="true" />
          <span>{t('site.location')}</span>
        </div>
      </Reveal>

      <Reveal>
        <Eyebrow className="mb-5">{t('aboutPage.hero.eyebrow')}</Eyebrow>
        <h1 className="max-w-4xl text-[2.6rem] leading-[1.08] tracking-tight sm:text-6xl lg:text-[5rem] lg:leading-[1.04]">
          {t('aboutPage.hero.titleStart')}
          <span className="italic text-ember">{t('aboutPage.hero.titleAccent')}</span>
          {t('aboutPage.hero.titleEnd')}
        </h1>
      </Reveal>

      <div className="mt-14 grid gap-16 lg:mt-20 lg:grid-cols-[5fr_6fr] lg:gap-20">
        <Reveal delay={80}>
          <div className="max-w-xl">
            {/* Drop cap only in LTR: ::first-letter would break Urdu letter joining. */}
            <p className="text-xl leading-9 ltr:first-letter:float-left ltr:first-letter:me-3 ltr:first-letter:mt-1.5 ltr:first-letter:text-[4.6rem] ltr:first-letter:leading-[0.8] ltr:first-letter:text-ember">
              {t('aboutPage.hero.lead')}
            </p>
            <p className="mt-6 text-[17px] leading-8 opacity-80">{t('aboutPage.hero.body')}</p>
            <p className="mt-6 text-[17px] leading-8 opacity-80">{t('aboutPage.hero.body2')}</p>
            <p className="mt-10 flex items-center gap-3 italic text-ember">
              <span className="h-px w-10 bg-ember/60" aria-hidden="true" />
              {t('aboutPage.hero.signature')}
            </p>
          </div>
        </Reveal>

        <Reveal delay={160}>
          <div className="relative mx-auto max-w-md pb-16 lg:max-w-none lg:pb-24">
            <figure className="ms-auto w-[86%]">
              <div className="rounded-sm bg-[var(--print-paper)] p-2 shadow-[var(--print-shadow)] sm:p-2.5">
                <ImageTile
                  className="aspect-[4/5]"
                  src={HERO_MAIN_IMAGE}
                  alt={t('aboutPage.hero.mainAlt')}
                  placeholder={<LanternMark className="h-24 w-auto text-tile-accent" />}
                />
              </div>
              <figcaption className="mt-3 text-end text-sm italic opacity-65">
                <span className={`me-2 not-italic text-accent ${SMALL_CAPS}`}>
                  {t('aboutPage.hero.figure', { number: 1 })}
                </span>
                {t('aboutPage.hero.mainCaption')}
              </figcaption>
            </figure>

            <figure className="absolute bottom-0 start-0 w-[48%] -rotate-3">
              <span
                aria-hidden="true"
                className="absolute -top-3 left-1/2 z-10 h-6 w-20 -translate-x-1/2 rotate-2 bg-accent/30"
              />
              <div className="rounded-sm bg-[var(--print-paper)] p-2 shadow-[var(--print-shadow-hover)]">
                <ImageTile
                  className="aspect-square"
                  src={keepsake?.coverImage.url ?? HERO_INSET_IMAGE}
                  alt={keepsake?.name ?? t('aboutPage.hero.insetAlt')}
                  placeholder={<LanternMark className="h-16 w-auto text-tile-accent" />}
                />
                <figcaption className="px-1 pb-1 pt-2.5 text-center text-sm italic opacity-75">
                  {keepsake?.name ?? t('aboutPage.hero.insetCaption')}
                </figcaption>
              </div>
            </figure>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function QuoteBand() {
  const { t } = useTranslation();

  return (
    <section className="dark relative w-full overflow-hidden border-y border-border bg-background py-24 text-foreground sm:py-28">
      <BotanicalCorner className="pointer-events-none absolute -bottom-6 -left-4 h-44 w-44 text-accent opacity-30" />
      <BotanicalCorner
        flip
        className="pointer-events-none absolute -right-4 -top-6 h-44 w-44 rotate-180 text-accent opacity-30"
      />
      <Reveal className="relative mx-auto max-w-4xl px-6 text-center">
        <LanternMark className="mx-auto mb-8 h-14 w-auto text-accent opacity-80" />
        <blockquote>
          <p className="text-[1.75rem] italic leading-[1.45] sm:text-4xl sm:leading-[1.4]">
            <span aria-hidden="true" className="text-accent">
              “
            </span>
            {t('aboutPage.quote.text')}
            <span aria-hidden="true" className="text-accent">
              ”
            </span>
          </p>
          <footer className={`mt-8 text-sm text-accent ${SMALL_CAPS}`}>
            {t('aboutPage.quote.cite')}
          </footer>
        </blockquote>
      </Reveal>
    </section>
  );
}

function Principles() {
  const { t } = useTranslation();

  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="grid gap-12 lg:grid-cols-[2fr_3fr] lg:gap-20">
        <Reveal>
          <div className="lg:sticky lg:top-32">
            <Eyebrow className="mb-4">{t('aboutPage.principles.eyebrow')}</Eyebrow>
            <h2 className="text-4xl leading-tight tracking-snug sm:text-5xl">
              {t('aboutPage.principles.title')}
            </h2>
            <p className="mt-6 max-w-sm text-[17px] italic leading-8 opacity-70">
              {t('aboutPage.principles.intro')}
            </p>
          </div>
        </Reveal>

        <ol className="border-b border-border">
          {PRINCIPLES.map((key, index) => (
            <li key={key} className="border-t border-border">
              <Reveal delay={index * 90}>
                <div className="grid grid-cols-[3.25rem_1fr] gap-x-5 py-10 sm:grid-cols-[4.5rem_1fr] sm:gap-x-8 sm:py-12">
                  <span
                    aria-hidden="true"
                    className="text-4xl italic leading-none text-accent sm:text-5xl"
                  >
                    {NUMERALS[index]}.
                  </span>
                  <div>
                    <h3 className="text-2xl leading-snug sm:text-[1.7rem]">
                      {t(`aboutPage.principles.${key}.title`)}
                    </h3>
                    <p className="mt-3 text-[17px] leading-8 opacity-80">
                      {t(`aboutPage.principles.${key}.body`)}
                    </p>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Closing() {
  const { t } = useTranslation();

  return (
    <section className="px-4 pb-24 pt-4 sm:px-6">
      <Divider />
      <Reveal className="mx-auto max-w-2xl text-center">
        <LanternMark className="mx-auto mb-7 h-16 w-auto text-accent" />
        <h2 className="text-3xl leading-tight tracking-snug sm:text-[2.6rem]">
          {t('aboutPage.closing.title')}
        </h2>
        <p className="mx-auto mt-5 max-w-lg text-[17px] italic leading-8 opacity-75">
          {t('aboutPage.closing.body')}
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link
            to="/catalog"
            className="rounded-sm bg-ember px-8 py-3.5 text-xs uppercase tracking-label text-ember-foreground transition hover:brightness-110"
          >
            {t('aboutPage.closing.browse')}
          </Link>
          <Link
            to="/#offer"
            className="rounded-sm border border-[var(--button-border)] px-8 py-3.5 text-xs uppercase tracking-label transition hover:border-ember hover:text-ember"
          >
            {t('aboutPage.closing.browseKeepsakes')}
          </Link>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-sm border border-[var(--button-border)] px-8 py-3.5 text-xs uppercase tracking-label transition hover:border-ember hover:text-ember"
          >
            <MessageCircle className="h-4 w-4" />
            {t('aboutPage.closing.message')}
          </a>
        </div>
      </Reveal>
    </section>
  );
}
