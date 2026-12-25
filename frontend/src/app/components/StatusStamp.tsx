import { useTranslation } from 'react-i18next';
import type { OrderStatus } from '@/app/api/types';
import type { BadgeTone } from '@/app/components/ui/Badge';
import { cn } from '@/app/lib/cn';
import { orderStatusTone } from '@/app/lib/orderStatus';

/** Ink for each status, by its tone: the shop's red, lake blue, gold. */
const STAMP_INK: Record<BadgeTone, string> = {
  success: 'border-lake/70 text-lake',
  gold: 'border-accent/70 text-accent',
  danger: 'border-destructive/70 text-destructive',
  neutral: 'border-ember/60 text-ember',
  muted: 'border-dashed border-current opacity-70',
};

/** An order's status as a small ink stamp, set a little crooked (orders list, order page). */
export default function StatusStamp({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-block -rotate-3 rounded-[2px] border-[1.5px] px-2 py-0.5 text-sm leading-tight tracking-caps [font-variant-caps:all-small-caps] rtl:rotate-3',
        STAMP_INK[orderStatusTone(status)],
        className
      )}
    >
      {t(`account.orderStatus.${status}`)}
    </span>
  );
}
