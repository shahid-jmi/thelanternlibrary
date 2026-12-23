import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MessageCircle } from 'lucide-react';
import ChinarLeaf from '@/app/components/ChinarLeaf';
import ImageTile from '@/app/components/ImageTile';
import LanternMark from '@/app/components/LanternMark';
import Reveal from '@/app/components/Reveal';
import Divider from '@/app/components/Divider';
import { BotanicalCorner } from '@/app/components/Botanicals';
import { Eyebrow } from '@/app/components/ui';
import { WHATSAPP_URL } from '@/app/lib/site';
import { useCategories } from '@/app/queries/categories';
import GallerySection from './about/GallerySection';
import { usePageMeta } from '@/app/lib/usePageMeta';

// Stand-ins until the shop's own photography is ready — swap for real shots of
// the reading room and the stall when available.
const HERO_MAIN_IMAGE =
  'https://images.pexels.com/photos/16390238/pexels-photo-16390238/free-photo-of-a-book-store-with-books-and-lamps-on-the-shelves.jpeg?auto=compress&cs=tinysrgb&fm=webp&w=1200';
const HERO_INSET_IMAGE =
  'https://images.pexels.com/photos/20228246/pexels-photo-20228246/free-photo-of-cup-with-tea-next-to-a-stack-of-books.jpeg?auto=compress&cs=tinysrgb&fm=webp&w=800';

const PRINCIPLES = ['handpicked', 'conversation', 'keepsakes'] as const;
const NUMERALS = ['i', 'ii', 'iii'];

/** EB Garamond's true small capitals, for running heads and labels. */
const SMALL_CAPS = '[font-variant-caps:all-small-caps] tracking-wider';

export default function AboutPage() {
  const { t } = useTranslation();
  usePageMeta({ title: t('nav.about'), description: t('about.metaDescription'), path: '/about' });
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
    <section className="relative isolate">
      <ChinarLeaf className="pointer-events-none absolute -end-[170px] top-[46%] -z-10 w-[480px] -translate-y-1/2 -rotate-[16deg] text-gold opacity-20 lg:-end-[220px] lg:top-[340px] lg:w-[720px] lg:opacity-30 rtl:rotate-[16deg]" />

      <div className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:px-6 sm:pb-20 sm:pt-10 lg:px-8 lg:pb-28 lg:pt-14">
        {/* Running head, as at the top of a printed page. */}
        <Reveal>
          <div className={`mb-8 flex items-center gap-4 text-sm opacity-70 sm:mb-12 ${SMALL_CAPS}`}>
            <span>{t('aboutPage.runningHead')}</span>
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
            <span>{t('site.location')}</span>
          </div>
        </Reveal>

        <Reveal>
          <Eyebrow className="mb-4 sm:mb-5">{t('aboutPage.hero.eyebrow')}</Eyebrow>
          <h1 className="max-w-4xl text-[2.25rem] leading-[1.1] tracking-tight sm:text-6xl lg:text-[5rem] lg:leading-[1.04]">
            {t('aboutPage.hero.titleStart')}
            <span className="italic text-ember">{t('aboutPage.hero.titleAccent')}</span>
            {t('aboutPage.hero.titleEnd')}
          </h1>
        </Reveal>

        <div className="mt-8 grid gap-12 sm:mt-14 sm:gap-16 lg:mt-20 lg:grid-cols-[5fr_6fr] lg:gap-20">
          <Reveal delay={80}>
            <div className="max-w-xl">
              {/* Drop cap only in LTR: ::first-letter would break Urdu letter joining. */}
              <p className="text-lg leading-8 ltr:first-letter:float-left ltr:first-letter:me-2.5 ltr:first-letter:mt-1 ltr:first-letter:text-[3.6rem] ltr:first-letter:leading-[0.8] ltr:first-letter:text-ember sm:text-xl sm:leading-9 sm:ltr:first-letter:me-3 sm:ltr:first-letter:mt-1.5 sm:ltr:first-letter:text-[4.6rem]">
                {t('aboutPage.hero.lead')}
              </p>
              <p className="mt-5 text-base leading-7 opacity-80 sm:mt-6 sm:text-[17px] sm:leading-8">
                {t('aboutPage.hero.body')}
              </p>
              <p className="mt-5 text-base leading-7 opacity-80 sm:mt-6 sm:text-[17px] sm:leading-8">
                {t('aboutPage.hero.body2')}
              </p>
              <p className="mt-7 flex items-center gap-3 italic text-ember sm:mt-10">
                <span className="h-px w-10 bg-ember/60" aria-hidden="true" />
                {t('aboutPage.hero.signature')}
              </p>
            </div>
          </Reveal>

          <Reveal delay={160}>
            <div className="relative mx-auto max-w-sm pb-14 sm:max-w-md sm:pb-16 lg:max-w-none lg:pb-24">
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
      </div>
    </section>
  );
}

function QuoteBand() {
  const { t } = useTranslation();

  return (
    <section className="dark relative w-full overflow-hidden border-y border-border bg-background py-14 text-foreground sm:py-28">
      <BotanicalCorner className="pointer-events-none absolute -bottom-6 -left-4 h-28 w-28 text-accent opacity-30 sm:h-44 sm:w-44" />
      <BotanicalCorner
        flip
        className="pointer-events-none absolute -right-4 -top-6 h-28 w-28 rotate-180 text-accent opacity-30 sm:h-44 sm:w-44"
      />
      <Reveal className="relative mx-auto max-w-4xl px-6 text-center">
        <LanternMark className="mx-auto mb-6 h-11 w-auto text-accent opacity-80 sm:mb-8 sm:h-14" />
        <blockquote>
          <p className="text-[1.5rem] italic leading-[1.45] sm:text-4xl sm:leading-[1.4]">
            <span aria-hidden="true" className="text-accent">
              “
            </span>
            {t('aboutPage.quote.text')}
            <span aria-hidden="true" className="text-accent">
              ”
            </span>
          </p>
          <footer className={`mt-6 text-sm text-accent sm:mt-8 ${SMALL_CAPS}`}>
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
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20 lg:px-8 lg:py-28">
      <div className="grid gap-6 sm:gap-12 lg:grid-cols-[2fr_3fr] lg:gap-20">
        <Reveal>
          <div className="lg:sticky lg:top-32">
            <Eyebrow className="mb-4">{t('aboutPage.principles.eyebrow')}</Eyebrow>
            <h2 className="text-3xl leading-tight tracking-snug sm:text-5xl">
              {t('aboutPage.principles.title')}
            </h2>
            <p className="mt-4 max-w-sm text-base italic leading-7 opacity-70 sm:mt-6 sm:text-[17px] sm:leading-8">
              {t('aboutPage.principles.intro')}
            </p>
          </div>
        </Reveal>

        <ol className="border-b border-border">
          {PRINCIPLES.map((key, index) => (
            <li key={key} className="border-t border-border">
              <Reveal delay={index * 90}>
                <div className="grid grid-cols-[2.5rem_1fr] gap-x-4 py-7 sm:grid-cols-[4.5rem_1fr] sm:gap-x-8 sm:py-12">
                  <span
                    aria-hidden="true"
                    className="text-3xl italic leading-none text-accent sm:text-5xl"
                  >
                    {NUMERALS[index]}.
                  </span>
                  <div>
                    <h3 className="text-xl leading-snug sm:text-[1.7rem]">
                      {t(`aboutPage.principles.${key}.title`)}
                    </h3>
                    <p className="mt-2 text-base leading-7 opacity-80 sm:mt-3 sm:text-[17px] sm:leading-8">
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
    <section className="px-4 pb-16 pt-2 sm:px-6 sm:pb-24 sm:pt-4">
      <Divider />
      <Reveal className="mx-auto max-w-2xl text-center">
        <LanternMark className="mx-auto mb-5 h-12 w-auto text-accent sm:mb-7 sm:h-16" />
        <h2 className="text-3xl leading-tight tracking-snug sm:text-[2.6rem]">
          {t('aboutPage.closing.title')}
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-base italic leading-7 opacity-75 sm:mt-5 sm:text-[17px] sm:leading-8">
          {t('aboutPage.closing.body')}
        </p>
        {/* Phones: the three buttons stacked at one width. */}
        <div className="mx-auto mt-8 flex max-w-xs flex-col gap-3 sm:mt-10 sm:max-w-none sm:flex-row sm:flex-wrap sm:justify-center sm:gap-4">
          <Link
            to="/catalog"
            className="rounded-sm bg-ember px-8 py-3.5 text-center text-xs uppercase tracking-label text-ember-foreground transition hover:brightness-110"
          >
            {t('aboutPage.closing.browse')}
          </Link>
          <Link
            to="/#offer"
            className="rounded-sm border border-[var(--button-border)] px-8 py-3.5 text-center text-xs uppercase tracking-label transition hover:border-ember hover:text-ember"
          >
            {t('aboutPage.closing.browseKeepsakes')}
          </Link>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-sm border border-[var(--button-border)] px-8 py-3.5 text-xs uppercase tracking-label transition hover:border-ember hover:text-ember"
          >
            <MessageCircle className="h-4 w-4" />
            {t('aboutPage.closing.message')}
          </a>
        </div>
      </Reveal>
    </section>
  );
}
