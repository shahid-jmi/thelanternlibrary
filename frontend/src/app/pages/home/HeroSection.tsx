import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Banknote, CreditCard, Package, type LucideIcon } from 'lucide-react';
import ArchedPhoto from '@/app/components/ArchedPhoto';
import ChinarLeaf from '@/app/components/ChinarLeaf';
import { useEffect, useState, type CSSProperties } from 'react';
import { usePublicSettings } from '@/app/queries/orders';
import heroPhoto from '@/assets/images/hero/lantern-corner.webp';
import heroPhotoSmall from '@/assets/images/hero/lantern-corner-600.webp';
import { buttonClasses } from '@/app/components/ui/Button';

type ShopFact = { key: string; icon: LucideIcon; label: string };

/**
 * Shop facts for the line under the buttons, each with a small gold icon.
 * Packed by hand is always true of the shop; the payment facts are read from
 * the admin Settings so the hero never promises what checkout won't do.
 * Delivery (where, and free over a threshold) is left out: the banner right
 * above the header already says it. Packed by hand shows straight away; the
 * payment facts join it once the settings load (better no fact than a wrong
 * one).
 */
function useShopFacts(): ShopFact[] {
  const { t } = useTranslation();
  const { data: settings } = usePublicSettings();
  const facts: ShopFact[] = [{ key: 'packed', icon: Package, label: t('hero.facts.packedByHand') }];
  if (!settings) return facts;

  if (settings.onlinePayments) {
    facts.push({ key: 'online', icon: CreditCard, label: t('hero.facts.onlinePayments') });
  }
  if (settings.cod.enabled && !settings.cod.localOnly) {
    facts.push({ key: 'cod', icon: Banknote, label: t('hero.facts.cod') });
  }
  return facts;
}

/** Session storage key set once the hero entrance has played in this visit. */
const ENTRANCE_PLAYED_KEY = 'hero-entrance-played';

/**
 * Whether the entrance should play: only the first time the homepage opens
 * in a visit (a browser tab's session). Read once on mount, before the first
 * paint, so a return visit never flashes the dimmed start. Storage can be
 * unavailable (some private modes); then it just plays.
 */
function usePlayEntranceOnce(): boolean {
  const [play] = useState(() => {
    try {
      return sessionStorage.getItem(ENTRANCE_PLAYED_KEY) === null;
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(ENTRANCE_PLAYED_KEY, '1');
    } catch {
      // Not stored: it plays again next time, which is harmless.
    }
  }, []);
  return play;
}

/** Delay for one step of the hero entrance (see .hero-step in index.css). */
const step = (seconds: number) => ({ '--d': `${seconds}s` }) as CSSProperties;

/**
 * Hairline rule with a small diamond at its inner end, used to frame short
 * lines. On load the diamond appears and the rule draws outward from it.
 */
function Ornament({ flip = false }: { flip?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex flex-1 items-center gap-1.5 ${flip ? 'flex-row-reverse' : ''}`}
    >
      <span
        className={`hero-rule h-px flex-1 bg-gradient-to-r from-transparent to-gold/70 rtl:bg-gradient-to-l ${flip ? 'hero-rule-flip' : ''}`}
      />
      <span className="hero-diamond h-1.5 w-1.5 rotate-45 border border-gold/80" />
    </span>
  );
}

/**
 * The homepage's first screen: what we sell, one button, and the facts a
 * buyer checks first. The shop's name lives in the header, so the headline
 * says what the shop is instead.
 *
 * It opens with the lamp being lit (styles in index.css, "Homepage hero
 * entrance"): the arched photo warms from dim, the headline words rise in
 * turn, the ornaments draw out, then the rest follows. It plays on mount
 * rather than on scroll, since the hero is always in view, and only once
 * per visit: coming back to the homepage shows it as it is.
 */
export default function HeroSection() {
  const { t } = useTranslation();
  const facts = useShopFacts();
  const titleWords = t('hero.title').split(' ');
  const playEntrance = usePlayEntranceOnce();

  return (
    <section
      className={`hero-ease relative isolate overflow-hidden ${playEntrance ? '' : 'hero-played'}`}
    >
      <ChinarLeaf className="pointer-events-none absolute -end-[190px] top-[72%] -z-10 w-[520px] -translate-y-1/2 -rotate-[16deg] text-gold opacity-15 lg:-end-[250px] lg:top-[46%] lg:w-[760px] lg:opacity-25 rtl:rotate-[16deg]" />

      {/* Wide screens: the arch's tip and the headline's top on one line
          (start-aligned), the arch sized to stand about as tall as the text. */}
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 lg:items-start pb-12 pt-5 sm:gap-14 sm:px-6 sm:pb-16 sm:pt-14 md:pb-20 lg:grid-cols-2 lg:gap-16 lg:px-8">
        {/* The text: below the photo on phones, beside it (right) on lg+. */}
        <div className="lg:order-2">
          <div className="mx-auto max-w-xl text-center lg:mx-0 lg:text-start">
            {/* Each word its own span so they can rise in turn; the spaces
                stay plain text, so lines still break between words. */}
            <h1 className="text-[2.35rem] leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.75rem] xl:text-[5.25rem] rtl:leading-[1.45]">
              {titleWords.map((word, index) => (
                <span key={index}>
                  {index > 0 && ' '}
                  <span className="hero-word" style={{ '--i': index } as CSSProperties}>
                    {word}
                  </span>
                </span>
              ))}
            </h1>

            {/* The shop's tagline between ornaments, and its one-line story:
                the atmosphere, kept to two short lines under the plain headline. */}
            <div className="mx-auto mt-5 flex max-w-md items-center gap-4 sm:mt-8 lg:mx-0">
              <Ornament />
              <p
                className="hero-step shrink-0 text-xs uppercase tracking-wider text-ember sm:text-sm"
                style={step(0.6)}
              >
                {t('site.tagline')}
              </p>
              <Ornament flip />
            </div>
            <p
              className="hero-step mx-auto mt-2 max-w-md text-center text-lg italic opacity-75 sm:text-xl lg:mx-0"
              style={step(0.7)}
            >
              {t('hero.storyLine')}
            </p>

            <p
              className="hero-step mx-auto mt-4 max-w-[32rem] text-pretty text-base leading-7 opacity-85 sm:mt-8 sm:text-xl sm:leading-9 lg:mx-0"
              style={step(0.8)}
            >
              {t('hero.subtitle')}
            </p>

            {/* Books filled, keepsakes outlined: two real choices, the same size,
                with books still the first. */}
            <div
              className="hero-step mt-6 flex flex-col items-center gap-3 sm:mt-10 sm:flex-row sm:justify-center sm:gap-4 lg:justify-start"
              style={step(0.9)}
            >
              <Link
                to="/catalog"
                className={buttonClasses({ size: 'hero', className: 'w-full sm:w-auto' })}
              >
                {t('hero.cta')}
              </Link>
              <Link
                to="/keepsakes"
                className={buttonClasses({
                  variant: 'ember-outline',
                  size: 'hero',
                  className: 'w-full sm:w-auto',
                })}
              >
                {t('hero.secondaryCta')}
              </Link>
            </div>

            {/* Room for two rows from the start (in this script's own line
                height, so Urdu gets taller rows): the payment facts arrive
                with the settings and can wrap onto a second row, and the
                page below mustn't move when they do. */}
            <ul
              className="hero-step mt-8 flex min-h-[calc(2lh+0.5rem)] flex-wrap content-start justify-center gap-x-6 gap-y-2 text-sm sm:mt-10 lg:justify-start"
              style={step(1)}
            >
              {facts.map(({ key, icon: Icon, label }) => (
                <li key={key} className="inline-flex items-center gap-2">
                  <Icon aria-hidden="true" className="h-4 w-4 text-accent" strokeWidth={1.5} />
                  <span className="opacity-80">{label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* The photo, seen through a Kashmiri window arch: first and smaller on
            phones (the arch is the shop's signature, so it's never cropped to a
            strip), beside the text on lg+. */}
        <div className="order-first lg:order-1 lg:pt-2">
          <div className="hero-lamp mx-auto w-full max-w-[16rem] sm:max-w-[26rem] lg:max-w-[30rem] xl:max-w-[32rem]">
            <ArchedPhoto
              src={heroPhoto}
              // Phones show the arch 16rem wide: the 600px copy is plenty.
              srcSet={`${heroPhotoSmall} 600w, ${heroPhoto} 941w`}
              sizes="(min-width: 1280px) 32rem, (min-width: 1024px) 30rem, (min-width: 640px) 26rem, 16rem"
              alt={t('hero.imageAlt')}
              objectPosition="50% 62%"
              priority
            />
          </div>
        </div>
      </div>
    </section>
  );
}
