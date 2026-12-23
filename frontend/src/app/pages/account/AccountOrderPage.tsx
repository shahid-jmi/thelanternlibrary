import { useLocation, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '@/app/api/client';
import { cancelMyOrder, downloadMyReceipt, getMyOrder, requestReturn } from '@/app/api/customer';
import { customerKeys } from '@/app/auth/CustomerContext';
import PageFrame from '@/app/components/PageFrame';
import RetryMessage from '@/app/components/RetryMessage';
import Loader from '@/app/components/Loader';
import OrderDetail, { type OrderAccess } from './OrderDetail';

/** A signed-in customer's own order (/account/orders/:id). */
export default function AccountOrderPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  // Opened from the list: back to the same page of it.
  const from = (useLocation().state as { from?: unknown } | null)?.from;
  const backTo =
    typeof from === 'string' && from.startsWith('/account') ? from : '/account?tab=orders';
  const orderQuery = useQuery({ queryKey: customerKeys.order(id), queryFn: () => getMyOrder(id) });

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
        <RetryMessage
          message={getErrorMessage(orderQuery.error)}
          onRetry={() => void orderQuery.refetch()}
        />
      </PageFrame>
    );
  }

  const access: OrderAccess = {
    queryKey: customerKeys.order(id),
    cancel: (reason) => cancelMyOrder(id, reason),
    requestReturn: (body) => requestReturn(id, body),
    downloadReceipt: () => downloadMyReceipt(id),
    back: { to: backTo, label: t('account.backToOrders') },
  };
  return <OrderDetail order={orderQuery.data} access={access} />;
}
