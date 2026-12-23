import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import ArchedPhoto from '@/app/components/ArchedPhoto';
import ChinarLeaf from '@/app/components/ChinarLeaf';
import Reveal from '@/app/components/Reveal';
import { usePublicSettings } from '@/app/queries/orders';
import heroPhoto from '@/assets/images/hero/lantern-corner.webp';

/**
 * Shop facts for the line under the button, all read from the admin Settings
 * so the hero never promises what checkout won't do. Free delivery is left
 * out: the banner right above the header already says it. Nothing shows until the
 * settings load: better no line than a wrong one.
 */
function useShopFacts(): string[] {
  const { t } = useTranslation();
  const { data: settings } = usePublicSettings();
  if (!settings) return [];

  const facts = [
    settings.international.enabled ? t('hero.facts.deliveryAbroad') : t('hero.facts.deliveryIndia'),
  ];
  if (settings.onlinePayments) facts.push(t('hero.facts.onlinePayments'));
  if (settings.cod.enabled && !settings.cod.localOnly) facts.push(t('hero.facts.cod'));
  return facts;
}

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

/**
 * The homepage's first screen: what we sell, one button, and the facts a
 * buyer checks first. The shop's name lives in the header, so the headline
 * says what the shop is instead.
 */
export default function HeroSection() {
  const { t } = useTranslation();
  const facts = useShopFacts();

  return (
    <section className="relative isolate overflow-hidden">
      <ChinarLeaf className="pointer-events-none absolute -end-[190px] top-[72%] -z-10 w-[520px] -translate-y-1/2 -rotate-[16deg] text-gold opacity-15 lg:-end-[250px] lg:top-[46%] lg:w-[760px] lg:opacity-25 rtl:rotate-[16deg]" />

      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-12 pt-5 sm:gap-14 sm:px-6 sm:pb-16 sm:pt-14 md:pb-20 lg:grid-cols-2 lg:gap-16 lg:px-8">
        {/* Phones: a short, wide crop of the photo, then the text, so the first
            screen has both the feeling and the button. lg+: the arch beside it. */}
        <Reveal className="lg:order-2">
          <div className="mx-auto max-w-xl text-center lg:mx-0 lg:text-start">
            <img
              src={heroPhoto}
              alt={t('hero.imageAlt')}
              // Lowercase: this React version passes it to the DOM as written.
              {...{ fetchpriority: 'high' }}
              className="mb-5 aspect-[5/2] w-full sm:mb-7 sm:aspect-[16/7] rounded-sm object-cover shadow-[0_12px_28px_-16px_rgba(46,26,8,0.5)] lg:hidden"
              style={{ objectPosition: '50% 45%' }}
            />
            <h1 className="text-[2.35rem] leading-[1.06] tracking-tight sm:text-6xl lg:text-[4.25rem] rtl:leading-[1.45]">
              {t('hero.title')}
            </h1>

            {/* The shop's tagline between ornaments, and its one-line story:
                the atmosphere, kept to two short lines under the plain headline. */}
            <div className="mx-auto mt-5 flex max-w-md items-center gap-4 sm:mt-8 lg:mx-0">
              <Ornament />
              <p className="shrink-0 text-xs uppercase tracking-wider text-ember sm:text-sm">
                {t('site.tagline')}
              </p>
              <Ornament flip />
            </div>
            <p className="mx-auto mt-2 max-w-md text-center text-lg italic opacity-75 sm:text-xl lg:mx-0">
              {t('hero.storyLine')}
            </p>

            <p className="mx-auto mt-4 max-w-[32rem] text-[17px] leading-7 opacity-85 sm:mt-8 sm:text-xl sm:leading-9 lg:mx-0">
              {t('hero.subtitle')}
            </p>

            <div className="mt-6 flex flex-col items-center gap-4 sm:mt-10 sm:flex-row sm:justify-center sm:gap-6 lg:justify-start">
              <Link
                to="/catalog"
                className="w-full rounded-sm bg-ember px-10 py-4 text-center text-lg text-ember-foreground shadow-[0_10px_24px_-12px_var(--ember)] transition hover:-translate-y-px hover:brightness-110 sm:w-auto"
              >
                {t('hero.cta')}
              </Link>
              <a
                href="#offer"
                className="text-lg underline decoration-border underline-offset-[6px] opacity-80 transition hover:text-ember hover:decoration-ember hover:opacity-100"
              >
                {t('hero.secondaryCta')}
              </a>
            </div>

            {facts.length > 0 && (
              <ul className="mt-8 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[15px] opacity-75 sm:mt-10 lg:justify-start">
                {facts.map((fact, index) => (
                  <li key={fact} className="flex items-center gap-3">
                    {index > 0 && (
                      <span aria-hidden="true" className="h-1 w-1 rotate-45 bg-accent" />
                    )}
                    {fact}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Reveal>

        {/* The photo, seen through a Kashmiri window arch (lg+; phones get the crop above). */}
        <Reveal delay={120} className="hidden lg:order-1 lg:block">
          <div className="mx-auto w-full max-w-xs sm:max-w-sm lg:max-w-md">
            <ArchedPhoto src={heroPhoto} alt={t('hero.imageAlt')} objectPosition="50% 62%" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
