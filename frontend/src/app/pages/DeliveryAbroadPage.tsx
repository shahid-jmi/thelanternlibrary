import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { BookHeart, ChevronDown, CreditCard, MessageCircle, PackageSearch } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import PageFrame from '@/app/components/PageFrame';
import Loader from '@/app/components/Loader';
import Postmark from '@/app/components/Postmark';
import ApproxPrice from '@/app/components/ApproxPrice';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { usePublicSettings } from '@/app/queries/orders';
import { formatPrice } from '@/app/lib/format';
import { countryName } from '@/app/lib/countries';
import { COUNTRY_CURRENCY, HOME_CURRENCY, currencyName, useCurrency } from '@/app/lib/currency';
import { WHATSAPP_NUMBER, WHATSAPP_URL } from '@/app/lib/site';
import { cn } from '@/app/lib/cn';
import type { PublicSettings, ShippingZone } from '@/app/api/types';

/** Where most orders from abroad come from: shown as stamps when delivered to. */
const POPULAR_COUNTRIES = ['US', 'GB', 'AE', 'CA', 'AU', 'SA', 'QA', 'DE'];

const ZONE_ORDER: ShippingZone[] = [
  'neighbours',
  'middle_east',
  'europe',
  'north_america',
  'rest_of_world',
];

/** Credit the free endpoint asks for wherever its rates are shown. */
const RATES_CREDIT_URL = 'https://www.exchangerate-api.com';

/** Brown kraft card and its ink, the same in both themes, like the homepage tags. */
const KRAFT = '#d9bf93';
const INK = '#3b2a18';
const STAMP_INK = '#8b3a2a';

const SMALL_CAPS = 'text-xs uppercase tracking-[0.18em]';

/**
 * /delivery-abroad: for readers outside India, dressed as airmail. A title
 * over the red-and-blue airmail stripe; then the countries as postage
 * stamps, the promises as rubber stamps and a money-order converter on one
 * side, and the postage rates on a kraft card on the other. Every figure
 * comes from admin Settings. The homepage links here with an airmail banner
 * (home/AbroadBanner), as do the delivery tags, the top strip, the footer and
 * the shipping policy, all only while delivery abroad is switched on.
 */
export default function DeliveryAbroadPage() {
  const { t, i18n } = useTranslation();
  const settingsQuery = usePublicSettings();
  const settings = settingsQuery.data;

  usePageMeta({
    title: t('abroad.pageTitle'),
    description: t('abroad.lead'),
    path: '/delivery-abroad',
  });

  if (settingsQuery.isPending) {
    return (
      <PageFrame loading>
        <Loader />
      </PageFrame>
    );
  }

  // Switched off in admin Settings (or settings failed to load): say so
  // plainly, with the ways to ask, rather than a page of rates that don't apply.
  if (!settings?.international.enabled) {
    return (
      <PageFrame>
        <div className="mx-auto max-w-2xl">
          <h1 className="text-3xl tracking-snug sm:text-5xl">{t('abroad.pageTitle')}</h1>
          <p className="mt-4 text-lg leading-8 opacity-80">{t('order.countryIndiaOnly')}</p>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/shipping-policy" className="underline underline-offset-4 hover:text-ember">
              {t('delivery.shippingPolicy')}
            </Link>
            <Link to="/contact" className="underline underline-offset-4 hover:text-ember">
              {t('nav.contact')}
            </Link>
          </p>
        </div>
      </PageFrame>
    );
  }

  const offered = new Set(settings.international.countries);
  const countries = POPULAR_COUNTRIES.filter((code) => offered.has(code));

  return (
    <PageFrame>
      <div className="mx-auto max-w-6xl">
        {/* The title across the page, over the airmail stripe, franked. */}
        <Reveal>
          <header className="relative">
            <Postmark
              place={t('abroad.postmark')}
              className="absolute end-0 top-0 hidden h-24 w-24 text-ember/55 md:block"
            />
            <p className={cn(SMALL_CAPS, 'text-lake')}>{t('abroadBanner.byAirMail')}</p>
            <h1 className="mt-3 max-w-3xl text-balance text-4xl tracking-snug sm:text-5xl">
              {t('abroad.title')}
            </h1>
            <p className="mt-5 max-w-2xl text-pretty text-lg leading-8 opacity-80">
              {t('abroad.lead')}
            </p>
            <div aria-hidden="true" className="airmail-rule mt-8 rounded-full" />
          </header>
        </Reveal>

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
          <div className="space-y-10">
            {countries.length > 0 && (
              <Reveal>
                <CountryStamps countries={countries} language={i18n.language} />
              </Reveal>
            )}

            <Reveal delay={60}>
              <ul className="grid gap-x-8 sm:grid-cols-2">
                <RubberStamp icon={<PackageSearch />} title={t('abroad.tracked.title')}>
                  {t('abroad.tracked.body')}
                </RubberStamp>
                <RubberStamp icon={<MessageCircle />} title={t('abroad.help.title')}>
                  {t('abroad.help.body')}
                </RubberStamp>
                <RubberStamp icon={<CreditCard />} title={t('abroad.payment.title')}>
                  {t('abroad.payment.body')}
                </RubberStamp>
                <RubberStamp icon={<BookHeart />} title={t('abroad.packed.title')}>
                  {t('abroad.packed.body')}
                </RubberStamp>
              </ul>
            </Reveal>

            <Reveal delay={120}>
              <MoneyOrder />
            </Reveal>
          </div>

          {/* The rates stay in view beside the left column on wide screens. */}
          <div className="lg:sticky lg:top-[calc(var(--header-h,5rem)+1.5rem)] lg:self-start">
            <Reveal delay={120}>
              <RateCard settings={settings} />
            </Reveal>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}

/**
 * The countries most orders abroad come from, as postage stamps. With
 * currencies on, each is a button that switches prices to its currency; the
 * chosen one is franked with a postmark.
 */
function CountryStamps({ countries, language }: { countries: string[]; language: string }) {
  const { t } = useTranslation();
  const { enabled, currency, currencies, setCurrency } = useCurrency();

  return (
    <div>
      <p className="opacity-75">{enabled ? t('abroad.countriesPick') : t('abroad.countries')}</p>
      <ul className="mt-4 flex flex-wrap gap-3">
        {countries.map((code, index) => {
          const name = countryName(code, language);
          const target = COUNTRY_CURRENCY[code];
          const canPick = enabled && target !== undefined && currencies.includes(target);
          const picked = canPick && currency === target;
          const face = (
            <Stamp tilt={index % 2 === 0 ? -1.5 : 1.5} picked={picked} postmark={target}>
              <span className="block text-sm leading-tight">{name}</span>
              {target && <span className="mt-0.5 block text-[11px] text-lake">{target}</span>}
            </Stamp>
          );
          return (
            <li key={code}>
              {canPick ? (
                <button
                  type="button"
                  onClick={() => setCurrency(target)}
                  aria-pressed={picked}
                  className="rounded-sm transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/50"
                >
                  {face}
                </button>
              ) : (
                face
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** One postage stamp: perforated paper, a hairline frame inside, set a touch crooked. */
function Stamp({
  children,
  tilt,
  picked,
  postmark,
}: {
  children: ReactNode;
  tilt: number;
  picked: boolean;
  /** What the postmark on the chosen stamp says (its currency). */
  postmark?: string;
}) {
  return (
    <span
      className="relative block drop-shadow-[0_2px_3px_rgb(var(--shadow-ink)/calc(0.18*var(--shadow-k)))]"
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      <span className="stamp-perf block bg-card">
        <span
          className={cn(
            'block min-w-[6.5rem] border px-3 py-2 text-start',
            picked ? 'border-ember text-ember' : 'border-border'
          )}
        >
          {children}
        </span>
      </span>
      {picked && postmark && (
        <Postmark
          place={postmark}
          className="pointer-events-none absolute -end-3 -top-3 h-9 w-9 text-ember/80"
        />
      )}
    </span>
  );
}

/** A promise, with its icon inked on as a round rubber stamp. */
function RubberStamp({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-4 border-b border-dotted border-border py-5">
      <span
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 -rotate-12 items-center justify-center rounded-full border-[1.5px] opacity-85 [&>svg]:h-5 [&>svg]:w-5 [&>svg]:stroke-[1.5]"
        style={{ borderColor: STAMP_INK, color: STAMP_INK }}
      >
        {icon}
      </span>
      <span>
        <span className="block text-lg">{title}</span>
        <span className="mt-1 block text-sm leading-6 opacity-75">{children}</span>
      </span>
    </li>
  );
}

/**
 * The postage rates, on brown kraft card like the homepage tags: each zone a
 * line with a dotted leader to its starting charge, the time under it.
 */
function RateCard({ settings }: { settings: PublicSettings }) {
  const { t } = useTranslation();
  const zones = ZONE_ORDER.filter((key) => settings.international.zones[key]?.enabled);
  const indiaFree = settings.freeDeliveryThreshold;
  // When every zone shares one free-delivery threshold, say it once under the
  // list instead of on every line.
  const thresholds = new Set(
    zones.map((key) => settings.international.zones[key].freeDeliveryThreshold)
  );
  const sharedFree = thresholds.size === 1 ? [...thresholds][0] : undefined;

  return (
    <div className="drop-shadow-[0_10px_18px_rgb(var(--shadow-ink)/calc(0.22*var(--shadow-k)))] dark:drop-shadow-[0_10px_18px_rgba(0,0,0,0.5)]">
      <div
        className="relative px-6 pb-7 pt-8 [clip-path:polygon(18px_0,calc(100%-18px)_0,100%_18px,100%_100%,0_100%,0_18px)] sm:px-8"
        style={{ backgroundColor: KRAFT, color: INK }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className={cn(SMALL_CAPS, 'opacity-75')}>{t('abroad.rateCardEyebrow')}</p>
            <h2 className="mt-1 text-2xl tracking-tight">{t('abroad.delivery')}</h2>
          </div>
          <span style={{ color: STAMP_INK }}>
            <Postmark place={t('abroad.postmark')} className="h-14 w-14 opacity-80" />
          </span>
        </div>
        <span
          aria-hidden="true"
          className="mt-4 block h-px"
          style={{ backgroundColor: `${INK}40` }}
        />

        <dl className="mt-2">
          <RateLine
            label={t('abroad.india')}
            estimate={settings.estimates.domestic}
            price={
              indiaFree !== null ? t('delivery.freeOver', { amount: formatPrice(indiaFree) }) : null
            }
          />
          {zones.map((key) => {
            const zone = settings.international.zones[key];
            return (
              <RateLine
                key={key}
                label={t(`abroad.zone.${key}`)}
                estimate={zone.estimate}
                price={
                  zone.startingRate !== undefined ? (
                    <>
                      {t('abroad.from', { amount: formatPrice(zone.startingRate) })}
                      <ApproxPrice inr={zone.startingRate} className="ms-1.5 text-xs" />
                    </>
                  ) : null
                }
                note={
                  sharedFree === undefined && zone.freeDeliveryThreshold !== null
                    ? t('delivery.freeOver', { amount: formatPrice(zone.freeDeliveryThreshold) })
                    : null
                }
              />
            );
          })}
        </dl>

        {sharedFree !== undefined && sharedFree !== null && (
          <p className="mt-4 text-sm" style={{ color: STAMP_INK }}>
            {t('abroad.freeAbroad', { amount: formatPrice(sharedFree) })}
          </p>
        )}

        <p
          className="mt-5 border-t border-dotted pt-4 text-sm leading-6 opacity-80"
          style={{ borderColor: `${INK}55` }}
        >
          {t('abroad.customs')}{' '}
          <Link
            to="/shipping-policy"
            className="underline decoration-current/40 underline-offset-4 transition hover:decoration-current"
          >
            {t('delivery.shippingPolicy')}
          </Link>
        </p>

        {WHATSAPP_NUMBER && (
          <a
            href={`${WHATSAPP_URL}?text=${encodeURIComponent(t('abroad.whatsappMessage'))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-ember px-5 py-3 text-center text-ember-foreground transition hover:brightness-110"
          >
            <MessageCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
            {t('abroad.whatsappCta')}
          </a>
        )}
      </div>
    </div>
  );
}

/** "Europe and UK ········ from ₹1,400", the delivery time in italics beneath. */
function RateLine({
  label,
  estimate,
  price,
  note,
}: {
  label: string;
  estimate: string;
  price: ReactNode;
  note?: string | null;
}) {
  return (
    <div className="py-3">
      <div className="flex items-baseline gap-2">
        <dt className="shrink-0">{label}</dt>
        <span
          aria-hidden="true"
          className="min-w-4 flex-1 translate-y-[-0.2em] border-b border-dotted"
          style={{ borderColor: `${INK}66` }}
        />
        <dd className="shrink-0 text-end tabular-nums">{price}</dd>
      </div>
      {(estimate || note) && (
        <div className="mt-0.5 flex justify-between gap-4 text-sm italic opacity-75">
          <span>{estimate}</span>
          {note && <span className="not-italic">{note}</span>}
        </div>
      )}
    </div>
  );
}

/**
 * Type a rupee price, see roughly what it is in another currency, on a
 * money-order slip: underlined fields, the answer written large. Picking a
 * currency here also switches prices across the site. Hidden while
 * currencies are off (no rates).
 */
function MoneyOrder() {
  const { t, i18n } = useTranslation();
  const { enabled, currency, currencies, setCurrency, formatIn, updatedAt } = useCurrency();
  const [amount, setAmount] = useState('1000');
  const foreign = currencies.filter((code) => code !== HOME_CURRENCY);
  // While prices are still in rupees, convert to the first currency on offer.
  const target = currency !== HOME_CURRENCY ? currency : foreign[0];
  if (!enabled || !target) return null;

  const inr = Number(amount.replace(/[^\d.]/g, ''));
  const result = Number.isFinite(inr) && inr > 0 ? formatIn(inr, target) : null;
  const updated = updatedAt
    ? new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(updatedAt))
    : null;
  const field =
    'h-11 w-full border-0 border-b border-dashed border-foreground/40 bg-transparent px-1 text-lg focus-visible:border-ember focus-visible:outline-none';

  return (
    <section
      aria-labelledby="money-order-title"
      className="relative rounded-sm border border-dashed border-border bg-card/70 p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-4 border-b border-border/70 pb-3">
        <h2 id="money-order-title" className={cn(SMALL_CAPS, 'opacity-75')}>
          {t('abroad.converter')}
        </h2>
        <span className={cn(SMALL_CAPS, 'text-lake')}>{t('abroad.moneyOrder')}</span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <label className="block">
          <span className="text-sm opacity-70">{t('abroad.converterAmount')}</span>
          <span className="relative mt-1 block">
            <span
              aria-hidden="true"
              className="absolute start-1 top-1/2 -translate-y-1/2 text-lg opacity-70"
            >
              ₹
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className={cn(field, 'ps-6 tabular-nums')}
            />
          </span>
        </label>
        <label className="block">
          <span className="text-sm opacity-70">{t('currency.label')}</span>
          <span className="relative mt-1 block">
            <select
              value={target}
              onChange={(event) => setCurrency(event.target.value)}
              className={cn(field, 'appearance-none truncate pe-7')}
            >
              {foreign.map((code) => (
                <option key={code} value={code}>
                  {code} · {currencyName(code, i18n.language)}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute end-1 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60"
            />
          </span>
        </label>
      </div>

      <p
        aria-live="polite"
        className="mt-5 min-h-[3.25rem] text-5xl italic tracking-tight text-ember tabular-nums"
      >
        {result && (
          <>
            <span aria-hidden="true">≈ </span>
            <span className="sr-only">{t('currency.approximately')} </span>
            {result}
          </>
        )}
      </p>
      <p className="mt-2 text-sm leading-6 opacity-70">
        {updated ? t('abroad.converterNoteDated', { date: updated }) : t('abroad.converterNote')}{' '}
        <a
          href={RATES_CREDIT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-border underline-offset-4 transition hover:text-ember"
        >
          {t('abroad.ratesCredit')}
        </a>
      </p>
    </section>
  );
}
