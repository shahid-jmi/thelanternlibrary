import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { BookHeart, ChevronDown, CreditCard, MessageCircle, PackageSearch } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import GoldRule from '@/app/components/GoldRule';
import PageFrame from '@/app/components/PageFrame';
import Loader from '@/app/components/Loader';
import { usePageMeta } from '@/app/lib/usePageMeta';
import ApproxPrice from '@/app/components/ApproxPrice';
import { usePublicSettings } from '@/app/queries/orders';
import { formatPrice } from '@/app/lib/format';
import { countryName } from '@/app/lib/countries';
import { COUNTRY_CURRENCY, HOME_CURRENCY, currencyName, useCurrency } from '@/app/lib/currency';
import { WHATSAPP_NUMBER, WHATSAPP_URL } from '@/app/lib/site';
import { cn } from '@/app/lib/cn';
import type { PublicSettings, ShippingZone } from '@/app/api/types';

/** Where most orders from abroad come from: shown as chips when delivered to. */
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

/**
 * /delivery-abroad: for readers outside India. What delivery costs and how
 * long it takes per zone, that prices are in rupees (and roughly what they
 * come to), and a quick way to ask on WhatsApp. Every figure comes from
 * admin Settings. The homepage links here with a slim banner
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
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
        <Reveal>
          <h1 className="text-balance text-3xl tracking-snug sm:text-5xl">{t('abroad.title')}</h1>
          <GoldRule align="start" className="mt-4 max-w-[10rem]" />
          <p className="mt-6 max-w-prose text-pretty text-lg leading-8 opacity-80">
            {t('abroad.lead')}
          </p>

          {countries.length > 0 && <CountryChips countries={countries} language={i18n.language} />}

          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            <Assurance icon={<PackageSearch />} title={t('abroad.tracked.title')}>
              {t('abroad.tracked.body')}
            </Assurance>
            <Assurance icon={<MessageCircle />} title={t('abroad.help.title')}>
              {t('abroad.help.body')}
            </Assurance>
            <Assurance icon={<CreditCard />} title={t('abroad.payment.title')}>
              {t('abroad.payment.body')}
            </Assurance>
            <Assurance icon={<BookHeart />} title={t('abroad.packed.title')}>
              {t('abroad.packed.body')}
            </Assurance>
          </ul>
        </Reveal>

        <Reveal delay={120}>
          <DeliveryCard settings={settings} />
        </Reveal>
      </div>
    </PageFrame>
  );
}

/**
 * The countries most orders abroad come from. With currencies on, each one
 * is a button that switches prices to its currency.
 */
function CountryChips({ countries, language }: { countries: string[]; language: string }) {
  const { t } = useTranslation();
  const { enabled, currency, currencies, setCurrency } = useCurrency();
  const chipClass =
    'inline-flex h-10 items-center rounded-full border border-border bg-card px-4 text-sm';

  return (
    <div className="mt-6">
      <p className="text-sm opacity-70">
        {enabled ? t('abroad.countriesPick') : t('abroad.countries')}
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {countries.map((code) => {
          const name = countryName(code, language);
          const target = COUNTRY_CURRENCY[code];
          const canPick = enabled && target !== undefined && currencies.includes(target);
          return (
            <li key={code}>
              {canPick ? (
                <button
                  type="button"
                  onClick={() => setCurrency(target)}
                  aria-pressed={currency === target}
                  className={cn(
                    chipClass,
                    'transition hover:border-ember hover:text-ember',
                    currency === target && 'border-ember text-ember'
                  )}
                >
                  {name}
                  <span className="ms-2 text-xs opacity-65">{target}</span>
                </button>
              ) : (
                <span className={chipClass}>{name}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Assurance({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3 rounded-lg border border-border bg-card p-4">
      <span
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-ember [&>svg]:h-5 [&>svg]:w-5 [&>svg]:stroke-[1.5]"
      >
        {icon}
      </span>
      <span>
        <span className="block">{title}</span>
        <span className="mt-1 block text-sm leading-6 opacity-75">{children}</span>
      </span>
    </li>
  );
}

/** Delivery by zone, then the converter and the WhatsApp question. */
function DeliveryCard({ settings }: { settings: PublicSettings }) {
  const { t } = useTranslation();
  const zones = ZONE_ORDER.filter((key) => settings.international.zones[key]?.enabled);
  const indiaFree = settings.freeDeliveryThreshold;
  // When every zone shares one free-delivery threshold, say it once under the
  // list instead of on every row.
  const thresholds = new Set(
    zones.map((key) => settings.international.zones[key].freeDeliveryThreshold)
  );
  const sharedFree = thresholds.size === 1 ? [...thresholds][0] : undefined;

  return (
    <div className="rounded-lg border border-border bg-card p-6 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k))),0_10px_22px_-6px_rgb(var(--shadow-ink)/calc(0.16*var(--shadow-k)))] sm:p-8">
      <h3 className="text-2xl tracking-tight">{t('abroad.delivery')}</h3>

      <dl className="mt-5 divide-y divide-border/80">
        <ZoneRow
          label={t('abroad.india')}
          estimate={settings.estimates.domestic}
          price={
            indiaFree !== null ? t('delivery.freeOver', { amount: formatPrice(indiaFree) }) : null
          }
        />
        {zones.map((key) => {
          const zone = settings.international.zones[key];
          return (
            <ZoneRow
              key={key}
              label={t(`abroad.zone.${key}`)}
              estimate={zone.estimate}
              price={
                zone.startingRate !== undefined ? (
                  <>
                    {t('abroad.from', { amount: formatPrice(zone.startingRate) })}
                    <ApproxPrice inr={zone.startingRate} className="ms-2 text-xs" />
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
        <p className="border-t border-border/80 pt-3.5 text-sm text-ember">
          {t('abroad.freeAbroad', { amount: formatPrice(sharedFree) })}
        </p>
      )}

      <p className="mt-5 border-t border-border/80 pt-5 text-sm leading-6 opacity-75">
        {t('abroad.customs')}{' '}
        <Link
          to="/shipping-policy"
          className="underline decoration-border underline-offset-4 transition hover:text-ember hover:decoration-ember"
        >
          {t('delivery.shippingPolicy')}
        </Link>
      </p>

      <Converter />

      {WHATSAPP_NUMBER && (
        <a
          href={`${WHATSAPP_URL}?text=${encodeURIComponent(t('abroad.whatsappMessage'))}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-primary px-5 py-3 text-center text-sm uppercase tracking-[0.12em] text-primary-foreground transition hover:opacity-90"
        >
          <MessageCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          {t('abroad.whatsappCta')}
        </a>
      )}
    </div>
  );
}

function ZoneRow({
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
    <div className="flex items-start justify-between gap-4 py-3.5">
      <dt>
        <span className="block">{label}</span>
        {estimate && <span className="mt-0.5 block text-sm opacity-70">{estimate}</span>}
      </dt>
      <dd className="text-end text-ember tabular-nums">
        {price}
        {note && <span className="mt-0.5 block text-xs text-foreground opacity-65">{note}</span>}
      </dd>
    </div>
  );
}

/**
 * Type a rupee price, see roughly what it is in another currency. Picking a
 * currency here also switches the prices across the site. Hidden while
 * currencies are off (no rates).
 */
function Converter() {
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

  return (
    <div className="mt-6 border-t border-border/80 pt-6">
      <h4 className="text-xs uppercase tracking-[0.18em] opacity-70">{t('abroad.converter')}</h4>
      {/* One row: "₹ [1000] [EUR · Euro ▾]", the currency taking the rest. */}
      <div className="mt-3 flex items-center gap-2">
        <label className="flex shrink-0 items-center gap-2">
          <span aria-hidden="true" className="text-lg opacity-75">
            ₹
          </span>
          <span className="sr-only">{t('abroad.converterAmount')}</span>
          <input
            type="text"
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="h-11 w-28 rounded-sm border border-border bg-background px-3 text-base tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/50"
          />
        </label>
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{t('currency.label')}</span>
          <select
            value={target}
            onChange={(event) => setCurrency(event.target.value)}
            className="h-11 w-full truncate appearance-none rounded-sm border border-border bg-background pe-8 ps-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/50"
          >
            {foreign.map((code) => (
              <option key={code} value={code}>
                {code} · {currencyName(code, i18n.language)}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60"
          />
        </label>
      </div>
      <p
        aria-live="polite"
        className="mt-4 min-h-[3rem] text-4xl tracking-tight text-ember tabular-nums"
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
    </div>
  );
}
