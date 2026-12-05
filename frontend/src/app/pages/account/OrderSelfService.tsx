import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, XCircle } from 'lucide-react';
import { RETURN_REASONS, type CustomerOrder, type ReturnReason } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { cancelMyOrder, requestReturn } from '@/app/api/customer';
import { customerKeys } from '@/app/auth/CustomerContext';
import { FieldSelect, FieldTextArea } from '@/app/components/FormField';
import { Button } from '@/app/components/ui';

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/**
 * What a customer can do with their own order: cancel it before it's packed,
 * or ask to return it within a week of delivery. The server decides what's
 * allowed (canCancel / canRequestReturn); this only offers it.
 */
export default function OrderSelfService({ order }: { order: CustomerOrder }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'idle' | 'cancel' | 'return'>('idle');
  const [cancelReason, setCancelReason] = useState('');
  const [returnReason, setReturnReason] = useState<ReturnReason>('damaged');
  const [details, setDetails] = useState('');

  const onUpdated = (updated: CustomerOrder) => {
    queryClient.setQueryData(customerKeys.order(order._id), updated);
    void queryClient.invalidateQueries({ queryKey: ['customer', 'orders'] });
    setMode('idle');
  };

  const cancel = useMutation({
    meta: { toast: 'toast.orderCancelled' },
    mutationFn: () => cancelMyOrder(order._id, cancelReason.trim()),
    onSuccess: onUpdated,
  });
  const askReturn = useMutation({
    meta: { toast: 'toast.returnRequested' },
    mutationFn: () => requestReturn(order._id, { reason: returnReason, details: details.trim() }),
    onSuccess: onUpdated,
  });

  const request = order.returnRequest;
  if (!order.canCancel && !order.canRequestReturn && !request) return null;

  const submitCancel = (event: FormEvent) => {
    event.preventDefault();
    cancel.mutate();
  };
  const submitReturn = (event: FormEvent) => {
    event.preventDefault();
    askReturn.mutate();
  };

  return (
    <div className="rounded-sm border border-border bg-card p-5 text-sm">
      {request && (
        <div>
          <h2 className="mb-1 text-xs uppercase tracking-label opacity-60">{t('returns.title')}</h2>
          <p className={request.status === 'declined' ? 'text-destructive' : 'text-ember'}>
            {t(`returns.status.${request.status}`, { date: formatDate(request.requestedAt) })}
          </p>
          <p className="mt-1 opacity-75">{t(`returns.reason.${request.reason}`)}</p>
          {request.resolutionNote && (
            <p className="mt-2 italic opacity-80">
              {t('returns.shopNote')}: {request.resolutionNote}
            </p>
          )}
        </div>
      )}

      {order.canCancel && mode !== 'cancel' && (
        <div>
          <p className="opacity-75">{t('returns.cancelHint')}</p>
          <Button
            variant="destructive-outline"
            size="sm"
            className="mt-3"
            onClick={() => setMode('cancel')}
          >
            <XCircle className="h-4 w-4" />
            {t('returns.cancelOrder')}
          </Button>
        </div>
      )}
      {order.canCancel && mode === 'cancel' && (
        <form onSubmit={submitCancel}>
          <p className="mb-3">
            {order.paymentStatus === 'paid'
              ? t('returns.cancelConfirmPaid')
              : t('returns.cancelConfirm')}
          </p>
          <FieldTextArea
            id="cancel-reason"
            label={t('returns.cancelReason')}
            value={cancelReason}
            onChange={(value) => setCancelReason(value.slice(0, 300))}
          />
          {cancel.isError && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {getErrorMessage(cancel.error)}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="submit"
              variant="destructive-outline"
              size="sm"
              loading={cancel.isPending}
            >
              {t('returns.cancelSubmit')}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setMode('idle')}>
              {t('returns.keepOrder')}
            </Button>
          </div>
        </form>
      )}

      {order.canRequestReturn && mode !== 'return' && (
        <div>
          <p className="opacity-75">{t('returns.returnHint')}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setMode('return')}>
            <RotateCcw className="h-4 w-4" />
            {t('returns.requestReturn')}
          </Button>
        </div>
      )}
      {order.canRequestReturn && mode === 'return' && (
        <form onSubmit={submitReturn} className="space-y-3">
          <FieldSelect
            id="return-reason"
            label={t('returns.reasonLabel')}
            value={returnReason}
            onChange={(value) => setReturnReason(value as ReturnReason)}
          >
            {RETURN_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {t(`returns.reason.${reason}`)}
              </option>
            ))}
          </FieldSelect>
          <FieldTextArea
            id="return-details"
            label={t('returns.detailsLabel')}
            hint={t('returns.detailsHint')}
            value={details}
            onChange={(value) => setDetails(value.slice(0, 1000))}
          />
          {askReturn.isError && (
            <p role="alert" className="text-xs text-destructive">
              {getErrorMessage(askReturn.error)}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" loading={askReturn.isPending}>
              {t('returns.submit')}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setMode('idle')}>
              {t('admin.form.cancel')}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
