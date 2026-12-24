import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { PublicSettings } from '@/app/api/types';
import { FactsCard, returnsValue, type FactRow } from '@/app/components/DeliveryFactsCard';
import { DAMAGE_REPORT_HOURS, REFUND_BUSINESS_DAYS } from './policyContent';

/**
 * The refund policy at a glance, before its full text: when you can cancel,
 * the return window, how to report damage, and when and where the money goes.
 * Read from the same Settings and rules as the policy text, so they agree.
 */
export function buildRefundRows(settings: PublicSettings, t: TFunction): FactRow[] {
  const refundedTo = [
    ...(settings.onlinePayments ? [t('refundCard.toOnline')] : []),
    ...(settings.cod.enabled ? [t('refundCard.toCod')] : []),
    ...(settings.giftCards.sellOnline ? [t('refundCard.toGiftCard')] : []),
  ];
  return [
    { key: 'cancel', label: t('refundCard.cancel'), values: [t('refundCard.cancelValue')] },
    { key: 'returns', label: t('delivery.returns'), values: [returnsValue(settings.returns, t)] },
    {
      key: 'damage',
      label: t('refundCard.damage'),
      values: [t('refundCard.damageValue', { hours: DAMAGE_REPORT_HOURS })],
    },
    {
      key: 'refund',
      label: t('refundCard.refund'),
      values: [t('refundCard.refundValue', { days: REFUND_BUSINESS_DAYS })],
    },
    ...(refundedTo.length > 0
      ? [{ key: 'refundedTo', label: t('refundCard.refundedTo'), values: refundedTo }]
      : []),
  ];
}

export default function RefundFactsCard({ settings }: { settings: PublicSettings }) {
  const { t } = useTranslation();
  return <FactsCard rows={buildRefundRows(settings, t)} />;
}
