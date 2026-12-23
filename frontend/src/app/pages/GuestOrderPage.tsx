import { useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '@/app/api/client';
import {
  cancelGuestOrder,
  downloadGuestReceipt,
  getGuestOrder,
  requestGuestReturn,
} from '@/app/api/orders';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { lastShelf } from '@/app/lib/lastShelf';
import { WHATSAPP_URL } from '@/app/lib/site';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import OrderDetail, { type OrderAccess } from '@/app/pages/account/OrderDetail';

/**
 * A guest's order, opened from the private link in their confirmation
 * (/order/:id?token=…). Same page and actions as in an account.
 */
export default function GuestOrderPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  usePageMeta({ title: t('guestOrder.title'), noindex: true });
  const queryKey = ['guest-order', id, token] as const;
  const orderQuery = useQuery({
    queryKey,
    queryFn: () => getGuestOrder(id, token),
    enabled: Boolean(id && token),
    retry: false,
  });

  if (!token) {
    return (
      <PageFrame compact>
        <StatusMessage tone="error">
          {t('guestOrder.badLink')} <MessageUs />
        </StatusMessage>
      </PageFrame>
    );
  }
  if (orderQuery.isPending) {
    return (
      <PageFrame compact>
        <Loader />
      </PageFrame>
    );
  }
  if (orderQuery.isError) {
    return (
      <PageFrame compact>
        <StatusMessage tone="error">
          {getErrorMessage(orderQuery.error) || t('guestOrder.badLink')} <MessageUs />
        </StatusMessage>
      </PageFrame>
    );
  }

  const access: OrderAccess = {
    queryKey,
    cancel: (reason) => cancelGuestOrder(id, token, reason),
    requestReturn: (body) => requestGuestReturn(id, token, body),
    downloadReceipt: () => downloadGuestReceipt(id, token),
    token,
    back: { to: lastShelf(), label: t('cart.continueShopping') },
  };
  return <OrderDetail order={orderQuery.data} access={access} />;
}

/** A way out of a broken order link: the shop's WhatsApp. */
function MessageUs() {
  const { t } = useTranslation();
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-4"
    >
      {t('guestOrder.messageUs')}
    </a>
  );
}
