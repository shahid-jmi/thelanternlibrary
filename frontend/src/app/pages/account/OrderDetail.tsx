import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { regionLine } from '@/app/lib/countries';
import { ArrowLeft, BookOpen, Download, ExternalLink, MapPin, Package } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import type { CustomerOrder, OrderStatus, ReturnReason } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import { thumbAspect } from '@/app/cart/CartLineParts';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import { Button } from '@/app/components/ui';
import OrderPersonalization from '@/app/components/OrderPersonalization';
import LedgerSheet, { LEDGER_COVER } from '@/app/components/LedgerSheet';
import Postmark from '@/app/components/Postmark';
import StatusStamp from '@/app/components/StatusStamp';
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
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-2xl sm:text-3xl">
              {t('account.orderTitle', { number: order.orderNumber })}
            </h1>
            <StatusStamp status={order.status} />
          </div>
          <p className="mt-1 text-sm opacity-70">
            {t('account.placedOn', { date: formatDate(order.createdAt) })}
          </p>
          <div aria-hidden="true" className="mt-3 flex max-w-xs items-center gap-2">
            <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
            <span className="h-px flex-1 bg-gradient-to-r from-gold/70 to-transparent rtl:bg-gradient-to-l" />
          </div>
        </div>
        {order.receiptAvailable && (
          <Button variant="outline" loading={downloading} onClick={getReceipt}>
            <Download className="h-4 w-4" />
            {t('account.downloadReceipt')}
          </Button>
        )}
      </div>
      {receiptError && <StatusMessage tone="error">{receiptError}</StatusMessage>}

      {/* The parcel's route: the steps joined by a dotted line, each one
          reached franked with a postmark and its date, the rest still faint
          dashed rings. A cancelled, returned or expired order shows its
          stamp instead. */}
      <div className="mb-6 bg-card p-5 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_14px_32px_-10px_rgba(46,26,8,0.16)] sm:mb-8 sm:p-7">
        {stoppedEarly ? (
          <StatusStamp status={order.status} className="text-base" />
        ) : (
          <ol className="sm:grid sm:grid-cols-4">
            {PROGRESS.map((status, index) => {
              const done = index <= currentIndex;
              const at = reachedAt(status);
              const label = t(`account.orderStatus.${status}`);
              return (
                <li
                  key={status}
                  className="relative flex items-center gap-4 pb-6 last:pb-0 sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center"
                >
                  {/* The route on to the next step: down on phones, across from
                      tablets up; inked as far as the parcel has come. */}
                  {index < PROGRESS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute start-7 top-14 bottom-0 border-s-2 border-dotted sm:start-[calc(50%+1.75rem)] sm:top-7 sm:bottom-auto sm:h-0 sm:w-[calc(100%-3.5rem)] sm:border-s-0 sm:border-t-2',
                        index < currentIndex ? 'border-ember/60' : 'border-border'
                      )}
                    />
                  )}
                  <span className="relative flex h-14 w-14 shrink-0 items-center justify-center">
                    {done ? (
                      <Postmark place={label} className="h-14 w-14 text-ember/75" />
                    ) : (
                      <span className="h-12 w-12 rounded-full border-[1.5px] border-dashed border-border" />
                    )}
                  </span>
                  <span className="flex flex-col text-sm">
                    <span className={done ? '' : 'opacity-70'}>{label}</span>
                    {at && <span className="text-xs italic opacity-70">{formatDate(at)}</span>}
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
        {/* The items, as a page of the shop's ledger. */}
        <LedgerSheet className="self-start">
          {order.items.map((item, index) => (
            <li key={index} className="flex gap-3 py-4 sm:gap-5 sm:py-5">
              <div
                className={cn('w-14 shrink-0 sm:w-16', LEDGER_COVER, thumbAspect(item.itemType))}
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
        </LedgerSheet>

        <div className="space-y-5">
          <OrderSelfService order={order} access={access} />
          {/* The bill as the shop's receipt, torn at the foot like the cart's.
              The torn edge is a mask, so the shadow sits on a wrapper. */}
          <div className="drop-shadow-[0_6px_14px_rgba(46,26,8,0.14)]">
            <div className="receipt-slip bg-card px-6 pb-9 pt-6 text-sm">
              <div className="mb-5 text-center">
                <p className="text-base tracking-caps [font-variant-caps:all-small-caps]">
                  {t('cart.receiptShop')}
                </p>
                <p className="text-xs italic opacity-65">{t('site.location')}</p>
                <div
                  aria-hidden="true"
                  className="mx-auto my-3 flex max-w-[8rem] items-center gap-2"
                >
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70" />
                  <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
                  <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/70" />
                </div>
                <h2 className="text-lg">{t('cart.summary')}</h2>
              </div>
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
                <p className="mt-3 border-t border-dashed border-border pt-3 italic opacity-80">
                  {t('gift.yourNote')}: “{order.giftNote}”
                </p>
              )}
              <div className="mt-3 flex items-baseline justify-between border-t-[3px] border-double border-border pt-3 text-lg">
                <span>{t('cart.total')}</span>
                <span className="text-ember tabular-nums">{formatPrice(order.total)}</span>
              </div>
              <p className="mt-5 border-t border-dashed border-border pt-4 text-center text-xs italic opacity-70">
                {t('hero.facts.packedByHand')}
              </p>
            </div>
          </div>
          {/* Where it's going, as the parcel's label (as on saved addresses). */}
          <div className="bg-card p-2 text-sm shadow-[0_1px_2px_rgba(46,26,8,0.06),0_10px_22px_-8px_rgba(46,26,8,0.16)]">
            <div className="rounded-[2px] border border-dashed border-lake/45 p-4">
              <h2 className="flex items-center gap-2 text-xs tracking-caps text-lake [font-variant-caps:all-small-caps]">
                <MapPin aria-hidden="true" className="h-4 w-4" />
                {t('account.deliverToLabel')}
              </h2>
              <p className="mt-2 text-base">{order.customerName}</p>
              <p className="opacity-80">{order.customerPhone}</p>
              <p className="opacity-80">
                {order.addressLine}, {order.locality}, {order.city},{' '}
                {regionLine(order, i18n.language)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}
