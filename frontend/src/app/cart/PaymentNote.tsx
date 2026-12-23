import { useTranslation } from 'react-i18next';
import { cn } from '@/app/lib/cn';
import { joinWithAnd } from '@/app/lib/format';
import { usePublicSettings } from '@/app/queries/orders';

/**
 * One quiet line under Checkout: how you can pay and the returns rule, read
 * from the admin Settings so it matches checkout and the refund policy.
 */
export default function PaymentNote({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { data: settings } = usePublicSettings();
  if (!settings) return null;

  const facts: string[] = [];
  if (settings.onlinePayments) facts.push(t('delivery.payOnline'));
  if (settings.cod.enabled) {
    facts.push(
      settings.cod.localOnly
        ? t('delivery.payCodLocal', {
            states: joinWithAnd(settings.localStates, t('delivery.and')),
          })
        : t('delivery.payCod')
    );
  }
  const { returns } = settings;
  facts.push(
    !returns.enabled
      ? t('delivery.noteReturnsProblems')
      : returns.changeOfMind
        ? t('delivery.noteReturnsWithin', { count: returns.windowDays })
        : t('delivery.noteReturnsProblemsWithin', { count: returns.windowDays })
  );

  return (
    <p className={cn('text-center text-xs leading-5 opacity-70', className)}>
      {facts.map((fact, index) => (
        <span key={fact}>
          {index > 0 && (
            <span aria-hidden="true" className="mx-1.5 text-accent">
              ·
            </span>
          )}
          {fact}
        </span>
      ))}
    </p>
  );
}
