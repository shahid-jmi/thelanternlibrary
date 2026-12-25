import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { formatPrice, joinWithAnd } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import type { PublicSettings } from '@/app/api/types';

export type FactRow = { key: string; label: string; values: string[] };

/** The returns rule in a few words ("Within 7 days of delivery"). */
export function returnsValue(returns: PublicSettings['returns'], t: TFunction): string {
  return !returns.enabled
    ? t('delivery.returnsProblemsOnly')
    : returns.changeOfMind
      ? t('delivery.returnsWithin', { count: returns.windowDays })
      : t('delivery.returnsProblemsWithin', { count: returns.windowDays });
}

/**
 * The answers a buyer looks for before ordering, all read from the admin
 * Settings so they always match what checkout and the policy pages say.
 */
export function buildRows(settings: PublicSettings, t: TFunction): FactRow[] {
  const localStates = joinWithAnd(settings.localStates, t('delivery.and'));
  const rows: FactRow[] = [];

  if (settings.processingTime) {
    rows.push({
      key: 'dispatch',
      label: t('delivery.dispatch'),
      values: [settings.processingTime],
    });
  }
  if (settings.estimates.local && localStates) {
    rows.push({ key: 'local', label: localStates, values: [settings.estimates.local] });
  }
  if (settings.estimates.domestic) {
    rows.push({
      key: 'domestic',
      label: t('delivery.restOfIndia'),
      values: [settings.estimates.domestic],
    });
  }
  if (settings.international.enabled) {
    rows.push({ key: 'abroad', label: t('delivery.abroad'), values: [t('delivery.abroadValue')] });
  }
  if (settings.freeDeliveryThreshold !== null) {
    rows.push({
      key: 'free',
      label: t('delivery.freeDelivery'),
      values: [
        t('delivery.freeDeliveryValue', { amount: formatPrice(settings.freeDeliveryThreshold) }),
      ],
    });
  }

  const payment: string[] = [];
  if (settings.onlinePayments) payment.push(t('delivery.payOnline'));
  if (settings.cod.enabled) {
    const cod = settings.cod.localOnly
      ? t('delivery.payCodLocal', { states: localStates })
      : t('delivery.payCod');
    payment.push(
      settings.cod.fee > 0
        ? t('delivery.payCodFee', { method: cod, amount: formatPrice(settings.cod.fee) })
        : cod
    );
  }
  if (payment.length > 0) {
    rows.push({ key: 'payment', label: t('delivery.payment'), values: payment });
  }

  rows.push({
    key: 'returns',
    label: t('delivery.returns'),
    values: [returnsValue(settings.returns, t)],
  });

  return rows;
}

/**
 * Delivery, payment and returns as a library date-due slip, on the shipping
 * policy page. The homepage groups the same rows into
 * three cards (see home/DeliverySection).
 */
export default function DeliveryFactsCard({ settings }: { settings: PublicSettings }) {
  const { t } = useTranslation();
  return <FactsCard rows={buildRows(settings, t)} />;
}

/** Each stamp lands a little crooked, as a librarian's hand would leave it. */
const STAMP_TILTS = [-2.5, 1.5, -1, 2, -1.5, 1];

/**
 * The facts as the date-due slip pasted inside a library book: a red-ruled
 * heading, then one line per fact, the label written in and the answer
 * stamped in ink beside it, the inks alternating red and blue.
 */
export function FactsCard({ rows }: { rows: FactRow[] }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-md rounded-[2px] border border-border bg-card px-4 pb-3 pt-5 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k))),0_10px_22px_-6px_rgb(var(--shadow-ink)/calc(0.16*var(--shadow-k)))] sm:px-6">
      <p className="text-center text-base tracking-caps [font-variant-caps:all-small-caps]">
        {t('policies.slipTitle')}
      </p>
      {/* The slip's double red rule under its heading. */}
      <div aria-hidden="true" className="mt-2 space-y-[3px]">
        <div className="h-px bg-ember/60" />
        <div className="h-px bg-ember/60" />
      </div>
      <dl>
        {rows.map((row, index) => (
          <div
            key={row.key}
            className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] border-b border-lake/25 last:border-b-0"
          >
            <dt className="border-e border-ember/40 py-3 pe-3 text-sm leading-snug opacity-80">
              {row.label}
            </dt>
            <dd className="flex flex-col items-center justify-center gap-1.5 py-2.5 ps-3 text-center">
              {row.values.map((value, valueIndex) => {
                const stamp = index + valueIndex;
                return (
                  <span
                    key={value}
                    style={{ rotate: `${STAMP_TILTS[stamp % STAMP_TILTS.length]}deg` }}
                    className={cn(
                      'inline-block max-w-full rounded-[3px] border-[1.5px] px-2 py-0.5 text-sm leading-snug tracking-tight opacity-90 [font-variant-caps:all-small-caps]',
                      stamp % 2 === 0 ? 'border-ember/70 text-ember' : 'border-lake/70 text-lake'
                    )}
                  >
                    {value}
                  </span>
                );
              })}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
