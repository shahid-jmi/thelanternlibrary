import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookHeart, Leaf, MessageCircle, MessagesSquare, type LucideIcon } from 'lucide-react';
import { BotanicalCorner } from '@/app/components/Botanicals';
import ChinarLeaf from '@/app/components/ChinarLeaf';
import ImageTile from '@/app/components/ImageTile';
import LanternMark from '@/app/components/LanternMark';
import Reveal from '@/app/components/Reveal';
import Divider from '@/app/components/Divider';
import { WHATSAPP_URL } from '@/app/lib/site';
import { useCategories } from '@/app/queries/categories';
import GallerySection from './about/GallerySection';
import { usePageMeta } from '@/app/lib/usePageMeta';
import shopPhoto from '@/assets/images/hero/lantern-corner.webp';

const PRINCIPLES = ['handpicked', 'conversation', 'keepsakes'] as const;
/** A gold line icon beside each principle, in the site's icon style. */
const PRINCIPLE_ICONS: Record<(typeof PRINCIPLES)[number], LucideIcon> = {
  handpicked: BookHeart,
  conversation: MessagesSquare,
  keepsakes: Leaf,
};

/** EB Garamond's true small capitals, for running heads and labels. */
const SMALL_CAPS = '[font-variant-caps:all-small-caps] tracking-caps';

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
  // The small print is one of the shop's own keepsake photos; only uploaded
  // covers have a storage key (the rest are the placeholder image). Without
  // one the print is left out rather than filled with a stock photo.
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
          <h1 className="max-w-4xl text-[2.25rem] leading-[1.1] tracking-tight sm:text-6xl lg:text-[5rem] lg:leading-[1.04]">
            <AccentedTitle
              title={t('aboutPage.hero.title')}
              accent={t('aboutPage.hero.titleAccent')}
            />
          </h1>
        </Reveal>

        <div className="mt-8 grid gap-12 sm:mt-14 sm:gap-16 lg:mt-20 lg:grid-cols-[5fr_6fr] lg:gap-20">
          <Reveal delay={80}>
            <div className="max-w-xl">
              {/* Drop cap only in LTR: ::first-letter would break Urdu letter joining. */}
              <p className="text-lg leading-8 ltr:first-letter:float-left ltr:first-letter:me-2.5 ltr:first-letter:mt-1 ltr:first-letter:text-[3.6rem] ltr:first-letter:leading-[0.8] ltr:first-letter:text-ember sm:text-xl sm:leading-9 sm:ltr:first-letter:me-3 sm:ltr:first-letter:mt-1.5 sm:ltr:first-letter:text-[4.6rem]">
                {t('aboutPage.hero.lead')}
              </p>
              <p className="mt-5 text-base leading-8 opacity-85 sm:mt-6 sm:text-lg sm:leading-9">
                {t('aboutPage.hero.body')}
              </p>
              <p className="mt-5 text-base leading-8 opacity-85 sm:mt-6 sm:text-lg sm:leading-9">
                {t('aboutPage.hero.body2')}
              </p>
            </div>
          </Reveal>

          <Reveal delay={160}>
            <div
              className={`relative mx-auto max-w-sm sm:max-w-md lg:max-w-none ${
                keepsake ? 'pb-14 sm:pb-16 lg:pb-24' : ''
              }`}
            >
              <figure className="ms-auto w-[86%]">
                <div className="rounded-sm bg-[var(--print-paper)] p-2 shadow-[var(--print-shadow)] sm:p-2.5">
                  <ImageTile
                    className="aspect-[4/5]"
                    src={shopPhoto}
                    alt={t('hero.imageAlt')}
                    objectPosition="50% 62%"
                    placeholder={<LanternMark className="h-24 w-auto text-tile-accent" />}
                  />
                </div>
                <figcaption className="mt-3 text-end text-sm italic opacity-65">
                  {t('aboutPage.hero.mainCaption')}
                </figcaption>
              </figure>

              {keepsake && (
                <figure className="absolute bottom-0 start-0 w-[48%] -rotate-3">
                  <span
                    aria-hidden="true"
                    className="absolute -top-3 left-1/2 z-10 h-6 w-20 -translate-x-1/2 rotate-2 bg-accent/30"
                  />
                  <div className="rounded-sm bg-[var(--print-paper)] p-2 shadow-[var(--print-shadow-hover)]">
                    <ImageTile
                      className="aspect-square"
                      src={keepsake.coverImage.url}
                      alt={keepsake.name}
                      placeholder={<LanternMark className="h-16 w-auto text-tile-accent" />}
                    />
                    <figcaption className="px-1 pb-1 pt-2.5 text-center text-sm italic opacity-75">
                      {keepsake.name}
                    </figcaption>
                  </div>
                </figure>
              )}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/**
 * The heading with its one accented phrase ("small light") in ember italics.
 * The sentence stays whole in the translations; if a translation doesn't
 * contain the phrase, the heading simply shows without the accent.
 */
function AccentedTitle({ title, accent }: { title: string; accent: string }) {
  const at = accent ? title.indexOf(accent) : -1;
  if (at < 0) return <>{title}</>;
  return (
    <>
      {title.slice(0, at)}
      <span className="italic text-ember">{accent}</span>
      {title.slice(at + accent.length)}
    </>
  );
}

/** The shop's one-sentence ambition, set large on the dark band. */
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

/** Section numbers as a printed book sets them. */
const NUMERALS = ['I', 'II', 'III'];

/**
 * How the shop works, as three framed cards: the hairline frame with
 * botanical sprigs in its corners, as on the Chai Khana invitation, the login forms and
 * the policy pages, each with its number, an icon inked on as a round
 * stamp, then the promise. The diamond divider above sets it apart from
 * the gallery before it.
 */
function Principles() {
  const { t } = useTranslation();

  return (
    <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-20 lg:px-8 lg:pb-28">
      <Divider />
      <Reveal>
        <h2 className="text-center text-3xl leading-tight tracking-snug sm:text-5xl">
          {t('aboutPage.principles.title')}
        </h2>
        <div aria-hidden="true" className="mx-auto mt-4 flex max-w-[10rem] items-center gap-2">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70" />
          <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/70" />
        </div>
      </Reveal>

      <ul className="mt-10 grid gap-6 sm:mt-14 md:grid-cols-3 lg:gap-8">
        {PRINCIPLES.map((key, index) => {
          const PrincipleIcon = PRINCIPLE_ICONS[key];
          return (
            <li key={key}>
              <Reveal delay={index * 90} className="h-full">
                <div className="h-full bg-card p-2.5 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_14px_32px_-10px_rgba(46,26,8,0.18)]">
                  <div className="relative flex h-full flex-col items-center border border-accent/50 px-6 pb-9 pt-8 text-center sm:px-7">
                    <BotanicalCorner className="pointer-events-none absolute -left-1.5 -top-1.5 h-14 w-14 rotate-90 text-accent opacity-35" />
                    <BotanicalCorner
                      flip
                      className="pointer-events-none absolute -right-1.5 -top-1.5 h-14 w-14 -rotate-90 text-accent opacity-35"
                    />
                    <BotanicalCorner
                      flip
                      className="pointer-events-none absolute -bottom-1.5 -left-1.5 h-14 w-14 rotate-90 text-accent opacity-35"
                    />
                    <BotanicalCorner className="pointer-events-none absolute -bottom-1.5 -right-1.5 h-14 w-14 -rotate-90 text-accent opacity-35" />
                    <p aria-hidden="true" className={`text-sm text-accent ${SMALL_CAPS}`}>
                      {NUMERALS[index]}
                    </p>
                    {/* The icon, stamped on in red ink. */}
                    <span
                      aria-hidden="true"
                      className="mt-4 flex h-14 w-14 -rotate-6 items-center justify-center rounded-full border-[1.5px] border-ember/70 text-ember"
                    >
                      <PrincipleIcon className="h-6 w-6" strokeWidth={1.25} />
                    </span>
                    <h3 className="mt-5 text-balance text-xl leading-snug sm:text-2xl">
                      {t(`aboutPage.principles.${key}.title`)}
                    </h3>
                    <span aria-hidden="true" className="mt-4 h-px w-10 bg-gold/60" />
                    <p className="mt-4 text-pretty text-base leading-7 opacity-85">
                      {t(`aboutPage.principles.${key}.body`)}
                    </p>
                  </div>
                </div>
              </Reveal>
            </li>
          );
        })}
      </ul>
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
        <p className="mx-auto mt-4 max-w-lg text-base leading-8 opacity-85 sm:mt-5 sm:text-lg sm:leading-9">
          {t('aboutPage.closing.body')}
        </p>
        {/* "Something particular" is a question for a person, so WhatsApp is
            the main button; the keepsakes sit beside it, as on the homepage. */}
        <div className="mt-8 flex flex-col items-center gap-3 sm:mt-10 sm:flex-row sm:justify-center sm:gap-4">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-sm bg-ember px-8 py-4 text-lg text-ember-foreground shadow-[0_10px_24px_-12px_var(--ember)] transition hover:-translate-y-px hover:brightness-110 sm:w-auto"
          >
            <MessageCircle className="h-5 w-5" />
            {t('contact.whatsappCta')}
          </a>
          <Link
            to="/keepsakes"
            className="w-full rounded-sm border border-ember/70 px-8 py-[17px] text-center text-lg text-ember transition hover:-translate-y-px hover:border-ember hover:bg-ember/[0.06] sm:w-auto"
          >
            {t('hero.secondaryCta')}
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
