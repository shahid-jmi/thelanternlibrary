import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { formatPrice, joinWithAnd } from '@/app/lib/format';
import type { PublicSettings } from '@/app/api/types';

const SMALL_CAPS = '[font-variant-caps:all-small-caps] tracking-wider';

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
 * Delivery, payment and returns as a parcel label: label, dotted leader,
 * value, on the shipping policy page. The homepage groups the same rows into
 * three cards (see home/DeliverySection).
 */
export default function DeliveryFactsCard({ settings }: { settings: PublicSettings }) {
  const { t } = useTranslation();
  return <FactsCard rows={buildRows(settings, t)} />;
}

/** Rows of label, dotted leader and value, set as a parcel label. */
export function FactsCard({ rows }: { rows: FactRow[] }) {
  return (
    <div className="rounded-sm border border-border bg-card p-2.5 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_10px_24px_rgba(46,26,8,0.08)]">
      <dl className="space-y-4 rounded-[2px] border border-dashed border-lake/40 px-5 py-6 sm:px-8 sm:py-7">
        {rows.map((row) => (
          <div key={row.key} className="flex items-baseline gap-3">
            <dt className={`max-w-[45%] text-base leading-7 text-lake ${SMALL_CAPS}`}>
              {row.label}
            </dt>
            <span
              aria-hidden="true"
              className="min-w-6 flex-1 border-b border-dotted border-border"
            />
            <dd className="max-w-[60%] text-end leading-7">
              {row.values.map((value) => (
                <span key={value} className="block">
                  {value}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
