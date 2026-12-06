import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '@/app/api/client';
import { cancelMyOrder, downloadMyReceipt, getMyOrder, requestReturn } from '@/app/api/customer';
import { customerKeys } from '@/app/auth/CustomerContext';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import OrderDetail, { type OrderAccess } from './OrderDetail';

/** A signed-in customer's own order (/account/orders/:id). */
export default function AccountOrderPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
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
        <StatusMessage tone="error">{getErrorMessage(orderQuery.error)}</StatusMessage>
      </PageFrame>
    );
  }

  const access: OrderAccess = {
    queryKey: customerKeys.order(id),
    cancel: (reason) => cancelMyOrder(id, reason),
    requestReturn: (body) => requestReturn(id, body),
    downloadReceipt: () => downloadMyReceipt(id),
    back: { to: '/account', label: t('account.backToOrders') },
  };
  return <OrderDetail order={orderQuery.data} access={access} />;
}
