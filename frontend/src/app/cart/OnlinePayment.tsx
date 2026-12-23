import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CreditCard } from 'lucide-react';
import type { CustomerOrder, PaymentSession } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { confirmPayment, getPaymentSession } from '@/app/api/orders';
import { PaymentDismissed, payWithRazorpay } from '@/app/lib/razorpay';
import { Button } from '@/app/components/ui';

type Phase = 'idle' | 'paying' | 'confirming' | 'paid' | 'dismissed' | 'error';

/**
 * Pays an order online through Razorpay. Used straight after checkout (with
 * the session the order came back with, opened automatically) and from the
 * order page for an order still waiting on payment.
 *
 * The shop only counts a payment once the server has checked Razorpay's
 * signature; if that check can't be reached the webhook still marks it paid.
 */
export default function OnlinePayment({
  orderId,
  token,
  session,
  autoStart = false,
  onPaid,
  compact = false,
}: {
  orderId: string;
  token?: string;
  session?: PaymentSession | null;
  autoStart?: boolean;
  onPaid?: (order: CustomerOrder) => void;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState('');
  const started = useRef(false);

  const pay = useCallback(
    async (initial?: PaymentSession | null) => {
      setError('');
      setPhase('paying');
      try {
        const current = initial ?? (await getPaymentSession(orderId, token));
        const proof = await payWithRazorpay(current);
        setPhase('confirming');
        const order = await confirmPayment(orderId, proof, token);
        setPhase('paid');
        onPaid?.(order);
      } catch (cause) {
        if (cause instanceof PaymentDismissed) {
          setPhase('dismissed');
          return;
        }
        setError(getErrorMessage(cause));
        setPhase('error');
      }
    },
    [orderId, token, onPaid]
  );

  useEffect(() => {
    if (!autoStart || started.current) return;
    started.current = true;
    void pay(session);
  }, [autoStart, pay, session]);

  if (phase === 'paid') {
    return (
      <p role="status" className="text-sm text-ember">
        {t('payment.paid')}
      </p>
    );
  }

  const busy = phase === 'paying' || phase === 'confirming';
  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      {phase === 'confirming' && (
        <p role="status" className="text-sm opacity-75">
          {t('payment.confirming')}
        </p>
      )}
      {phase === 'dismissed' && (
        <p role="status" className="text-sm opacity-80">
          {t('payment.notFinished')}
        </p>
      )}
      {phase === 'error' && (
        <p role="alert" className="text-sm text-destructive">
          {error || t('payment.failed')}
        </p>
      )}
      <Button
        variant="ember"
        className={compact ? undefined : 'h-12 w-full'}
        size={compact ? 'sm' : undefined}
        loading={busy}
        onClick={() => void pay(null)}
      >
        {!busy && <CreditCard className="h-4 w-4" aria-hidden="true" />}
        {phase === 'idle' ? t('payment.payNow') : t('payment.tryAgain')}
      </Button>
    </div>
  );
}
