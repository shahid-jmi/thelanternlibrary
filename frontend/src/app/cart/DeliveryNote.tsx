import { useTranslation } from 'react-i18next';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import { usePublicSettings } from '@/app/queries/orders';

/**
 * One quiet line under a buy button: when it ships, free delivery and
 * returns, read from the admin Settings so it always matches checkout and the
 * policy pages. Nothing shows until the settings load.
 */
export default function DeliveryNote({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { data: settings } = usePublicSettings();
  if (!settings) return null;

  const facts: string[] = [];
  if (settings.processingTime) facts.push(settings.processingTime);
  if (settings.freeDeliveryThreshold !== null) {
    facts.push(t('delivery.freeOver', { amount: formatPrice(settings.freeDeliveryThreshold) }));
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
    <p className={cn('text-sm opacity-75', className)}>
      {facts.map((fact, index) => (
        <span key={fact}>
          {index > 0 && (
            <span aria-hidden="true" className="mx-2 text-accent">
              ·
            </span>
          )}
          {fact}
        </span>
      ))}
    </p>
  );
}
