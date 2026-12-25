import { Link, useParams, useSearchParams } from 'react-router';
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
import SwingingLantern from '@/app/components/SwingingLantern';
import { buttonClasses } from '@/app/components/ui/Button';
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

  if (!token) return <LostOrderLink />;
  if (orderQuery.isPending) {
    return (
      <PageFrame compact>
        <Loader />
      </PageFrame>
    );
  }
  if (orderQuery.isError) return <LostOrderLink detail={getErrorMessage(orderQuery.error)} />;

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

/**
 * A broken order link (no code, out of date, or mistyped), set like the
 * 404 page rather than an error box: the swinging lantern, a calm heading,
 * what may have happened, and the way out (the shop's WhatsApp, where an
 * order number is enough, or back to the books). The server's own reason,
 * when it gives one, follows in small print.
 */
function LostOrderLink({ detail }: { detail?: string }) {
  const { t } = useTranslation();
  return (
    <PageFrame compact>
      <div className="mx-auto max-w-lg text-center">
        <SwingingLantern />
        <h1 className="mt-8 text-3xl leading-tight sm:text-4xl">{t('guestOrder.lostTitle')}</h1>
        <p className="mt-4 leading-7 opacity-75">{t('guestOrder.badLink')}</p>
        {detail && <p className="mt-2 text-sm italic opacity-65">{detail}</p>}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className={buttonClasses()}>
            {t('guestOrder.messageUs')}
          </a>
          <Link to="/catalog" className={buttonClasses({ variant: 'ember-outline' })}>
            {t('cart.browse')}
          </Link>
        </div>
      </div>
    </PageFrame>
  );
}
