import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { INDIAN_STATES } from '@/app/api/types';
import { cn } from '@/app/lib/cn';
import { useDeliveryState } from '@/app/cart/deliveryState';

/**
 * "Deliver to [state]" in the cart, so delivery is priced before checkout.
 * India only: orders abroad pick their country at checkout.
 */
export default function DeliveryStatePicker({ className }: { className?: string }) {
  const { t } = useTranslation();
  const id = useId();
  const [state, setState] = useDeliveryState();

  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <label htmlFor={id} className="shrink-0 opacity-75">
        {t('cart.deliverTo')}
      </label>
      <select
        id={id}
        value={state}
        onChange={(event) => setState(event.target.value)}
        autoComplete="address-level1"
        className="min-w-0 max-w-[60%] truncate rounded-sm border border-border bg-background px-2 py-1.5 text-sm max-sm:text-[16px] transition hover:border-ember/60 focus:border-ember focus:outline-none"
      >
        <option value="">{t('cart.chooseState')}</option>
        {INDIAN_STATES.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </div>
  );
}
