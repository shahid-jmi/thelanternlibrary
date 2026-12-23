import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { regionLine } from '@/app/lib/countries';
import { ArrowLeft, BookOpen, Check, Download, ExternalLink, Package } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import type { CustomerOrder, OrderStatus, ReturnReason } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import { thumbAspect } from '@/app/cart/CartLineParts';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import { Button } from '@/app/components/ui';
import OrderPersonalization from '@/app/components/OrderPersonalization';
import OrderSelfService from './OrderSelfService';
import OnlinePayment from '@/app/cart/OnlinePayment';
import { useQueryClient } from '@tanstack/react-query';

const PROGRESS: OrderStatus[] = ['placed', 'packed', 'shipped', 'delivered'];

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/**
 * How an order page reaches the server: by the signed-in account, or by a
 * guest's private link. The page itself is the same either way.
 */
export interface OrderAccess {
  queryKey: readonly unknown[];
  cancel: (reason: string) => Promise<CustomerOrder>;
  requestReturn: (body: { reason: ReturnReason; details: string }) => Promise<CustomerOrder>;
  downloadReceipt: () => Promise<Blob>;
  /** A guest's private link token, for paying online. */
  token?: string;
  back: { to: string; label: string };
}

/** One order: progress, items, totals, delivery address, and what the customer can do. */
export default function OrderDetail({
  order,
  access,
}: {
  order: CustomerOrder;
  access: OrderAccess;
}) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [receiptError, setReceiptError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const reachedAt = (status: OrderStatus) =>
    order.timeline.filter((entry) => entry.status === status).at(-1)?.at;
  const stoppedEarly =
    order.status === 'cancelled' || order.status === 'returned' || order.status === 'expired';
  const currentIndex = PROGRESS.indexOf(order.status);

  const getReceipt = async () => {
    setDownloading(true);
    setReceiptError('');
    try {
      const blob = await access.downloadReceipt();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `receipt-${order.orderNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setReceiptError(getErrorMessage(requestError));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <PageFrame>
      <Link
        to={access.back.to}
        className="mb-5 inline-flex items-center gap-2 text-sm opacity-75 transition hover:opacity-100 sm:mb-8"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {access.back.label}
      </Link>

      <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl">
            {t('account.orderTitle', { number: order.orderNumber })}
          </h1>
          <p className="mt-1 text-sm opacity-70">
            {t('account.placedOn', { date: formatDate(order.createdAt) })}
          </p>
        </div>
        {order.receiptAvailable && (
          <Button variant="outline" loading={downloading} onClick={getReceipt}>
            <Download className="h-4 w-4" />
            {t('account.downloadReceipt')}
          </Button>
        )}
      </div>
      {receiptError && <StatusMessage tone="error">{receiptError}</StatusMessage>}

      <div className="mb-6 rounded-sm border border-border bg-card p-5 sm:mb-8 sm:p-6">
        {stoppedEarly ? (
          <p className="text-destructive">{t(`account.orderStatus.${order.status}`)}</p>
        ) : (
          // Phones: a vertical timeline with the date beside each step.
          // Tablet and up: four steps across.
          <ol className="sm:grid sm:grid-cols-4 sm:gap-2">
            {PROGRESS.map((status, index) => {
              const done = index <= currentIndex;
              const at = reachedAt(status);
              return (
                <li
                  key={status}
                  className="relative flex gap-3 pb-5 last:pb-0 sm:flex-col sm:items-center sm:gap-0 sm:pb-0 sm:text-center"
                >
                  {index < PROGRESS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute bottom-0 start-4 top-9 w-px -translate-x-1/2 rtl:translate-x-1/2 sm:hidden',
                        index < currentIndex ? 'bg-ember' : 'bg-border'
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs sm:mb-2',
                      done
                        ? 'border-ember bg-ember text-ember-foreground'
                        : 'border-border bg-card opacity-70'
                    )}
                  >
                    {done ? <Check className="h-4 w-4" /> : index + 1}
                  </span>
                  <span className="flex min-h-8 flex-col justify-center text-sm sm:min-h-0">
                    {/* Steps still to come stay readable: the filled circle and tick
                        are what mark the ones done. */}
                    <span className={done ? '' : 'opacity-70'}>
                      {t(`account.orderStatus.${status}`)}
                    </span>
                    {at && <span className="text-xs opacity-70">{formatDate(at)}</span>}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {order.paymentStatus === 'unpaid' &&
          order.status !== 'cancelled' &&
          order.status !== 'expired' && (
            <p className="mt-5 text-sm opacity-80">
              {order.paymentPlan === 'cod'
                ? t('account.payOnDelivery')
                : order.canPayOnline
                  ? t('payment.completeHint')
                  : t('account.awaitingPayment')}
            </p>
          )}
        {order.canPayOnline && (
          <div className="mt-3 max-w-xs">
            <OnlinePayment
              compact
              orderId={order._id}
              token={access.token}
              onPaid={(updated) => {
                queryClient.setQueryData(access.queryKey, updated);
                void queryClient.invalidateQueries({ queryKey: ['customer', 'orders'] });
              }}
            />
          </div>
        )}
        {order.shipment.courier && (
          <div className="mt-5 border-t border-border pt-4 text-sm">
            <p>
              {t('account.shippedWith', { courier: order.shipment.courier })}
              {order.shipment.trackingNumber &&
                ` · ${t('account.trackingNumber')}: ${order.shipment.trackingNumber}`}
            </p>
            {order.shipment.trackingUrl && (
              <a
                href={order.shipment.trackingUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-ember hover:opacity-80"
              >
                <ExternalLink className="h-4 w-4" />
                {t('admin.orders.trackParcel')}
              </a>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <ul className="divide-y divide-border rounded-sm border border-border bg-card">
          {order.items.map((item, index) => (
            <li key={index} className="flex gap-3 p-3 sm:gap-4 sm:p-4">
              <div
                className={cn(
                  'w-14 shrink-0 overflow-hidden rounded-sm border border-border bg-background',
                  thumbAspect(item.itemType)
                )}
              >
                {item.coverImageUrl ? (
                  <img src={item.coverImageUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center opacity-50">
                    {item.itemType === 'book' ? (
                      <BookOpen className="h-5 w-5" />
                    ) : (
                      <Package className="h-5 w-5" />
                    )}
                  </div>
                )}
              </div>
              <div className="flex min-w-0 flex-1 justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                  <p className="line-clamp-2 leading-snug">{item.title}</p>
                  {item.subtitle && <p className="text-sm opacity-70">{item.subtitle}</p>}
                  <p className="text-sm opacity-70">
                    {item.quantity} × {formatPrice(item.unitPrice)}
                  </p>
                  {item.personalization && (
                    <OrderPersonalization
                      personalization={item.personalization}
                      itemTitle={item.title}
                      orderNumber={order.orderNumber}
                      className="mt-2"
                    />
                  )}
                </div>
                <p className="shrink-0">{formatPrice(item.lineTotal)}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="space-y-4">
          <OrderSelfService order={order} access={access} />
          <div className="rounded-sm border border-border bg-card p-5 text-sm">
            <div className="flex justify-between">
              <span className="opacity-75">{t('cart.subtotal')}</span>
              <span>{formatPrice(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="mt-2 flex justify-between text-ember">
                <span>
                  {order.couponCode
                    ? t('cart.discountWithCode', { code: order.couponCode })
                    : t('cart.discount')}
                </span>
                <span>−{formatPrice(order.discount)}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between">
              <span className="opacity-75">
                {t(order.deliverySpeed === 'express' ? 'cart.deliveryExpress' : 'cart.delivery')}
              </span>
              <span>
                {order.deliveryCharge === 0 ? t('cart.free') : formatPrice(order.deliveryCharge)}
              </span>
            </div>
            {order.codFee > 0 && (
              <div className="mt-2 flex justify-between">
                <span className="opacity-75">{t('cart.codFee')}</span>
                <span>{formatPrice(order.codFee)}</span>
              </div>
            )}
            {order.giftWrapFee > 0 && (
              <div className="mt-2 flex justify-between">
                <span className="opacity-75">{t('gift.wrapRow')}</span>
                <span>{formatPrice(order.giftWrapFee)}</span>
              </div>
            )}
            {order.giftCardAmount > 0 && (
              <div className="mt-2 flex justify-between text-ember">
                <span>{t('giftCard.row', { code: order.giftCardCode })}</span>
                <span>−{formatPrice(order.giftCardAmount)}</span>
              </div>
            )}
            {order.giftNote && (
              <p className="mt-3 border-t border-border pt-3 italic opacity-80">
                {t('gift.yourNote')}: “{order.giftNote}”
              </p>
            )}
            <div className="mt-3 flex items-baseline justify-between border-t border-border pt-3 text-lg">
              <span>{t('cart.total')}</span>
              <span className="text-ember">{formatPrice(order.total)}</span>
            </div>
          </div>
          <div className="rounded-sm border border-border bg-card p-5 text-sm">
            <h2 className="mb-2 text-sm opacity-70">{t('admin.orders.deliverTo')}</h2>
            <p>{order.customerName}</p>
            <p className="opacity-80">{order.customerPhone}</p>
            <p className="opacity-80">
              {order.addressLine}, {order.locality}, {order.city},{' '}
              {regionLine(order, i18n.language)}
            </p>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}
