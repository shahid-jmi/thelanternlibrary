import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { BellRing, Check } from 'lucide-react';
import type { ItemType } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { subscribeToStockAlert } from '@/app/api/stockAlerts';
import { useCustomer } from '@/app/auth/CustomerContext';
import { fieldClass } from '@/app/components/FormField';
import { Button } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';

/**
 * "Email me when it's back" for a sold-out or unavailable item. Signed-in
 * customers get their address filled in.
 */
export default function BackInStockForm({
  itemType,
  itemId,
  className,
}: {
  itemType: ItemType;
  itemId: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const { customer } = useCustomer();
  const [email, setEmail] = useState(customer?.email ?? '');
  const subscribe = useMutation({ mutationFn: subscribeToStockAlert });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    subscribe.mutate({ itemType, itemId, email: email.trim() });
  };

  if (subscribe.isSuccess) {
    return (
      <p role="status" className={cn('flex items-center gap-2 text-sm text-ember', className)}>
        <Check className="h-4 w-4 shrink-0" />
        {t('stockAlert.done')}
      </p>
    );
  }

  return (
    <form
      onSubmit={submit}
      className={cn('rounded-sm border border-border bg-card/60 p-4', className)}
    >
      <p className="mb-3 flex items-center gap-2 text-sm">
        <BellRing className="h-4 w-4 shrink-0 text-ember" />
        {t('stockAlert.prompt')}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`stock-alert-${itemId}`} className="sr-only">
          {t('stockAlert.email')}
        </label>
        <input
          id={`stock-alert-${itemId}`}
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          dir="ltr"
          placeholder={t('stockAlert.email')}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={cn('h-10 min-w-0 flex-1 text-sm', fieldClass(subscribe.isError))}
        />
        <Button variant="ember" type="submit" loading={subscribe.isPending}>
          {t('stockAlert.submit')}
        </Button>
      </div>
      {subscribe.isError && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {getErrorMessage(subscribe.error)}
        </p>
      )}
    </form>
  );
}
