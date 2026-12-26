import { useSearchParams } from 'react-router';
import { Fragment, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { httpUrlOrNull } from '@/app/lib/safeUrl';
import { countryName, HOME_COUNTRY, regionLine } from '@/app/lib/countries';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  Gift,
  Globe,
  PenLine,
  Zap,
} from 'lucide-react';
import { ORDER_VIEWS, type AdminOrder, type OrderView, type PaymentMethod } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import {
  useAdminOrders,
  useDownloadReceipt,
  useOrderViewCounts,
  useResolveAttention,
  useResolveReturn,
  useUpdateDeliveryCharge,
  useUpdateOrderStatus,
  useUpdatePayment,
} from '@/app/queries/orders';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import { orderStatusTone } from '@/app/lib/orderStatus';
import { telHref } from '@/app/lib/contact';
import StatusMessage from '@/app/components/StatusMessage';
import { Badge, Button, Table, TableHead, TableRow, Td, Th } from '@/app/components/ui';
import {
  ConfirmOrderActionDialog,
  RecordPaymentDialog,
  ShipDialog,
} from '@/app/components/admin/OrderActionDialogs';
import { SelectControl, fieldClass } from '@/app/components/FormField';
import OrderPersonalization from '@/app/components/OrderPersonalization';
import SearchField from '@/app/components/admin/SearchField';
import RetryMessage from '@/app/components/RetryMessage';
import ClearSearchButton from '@/app/components/admin/ClearSearchButton';
import { TableSkeletonRows } from '@/app/components/Skeletons';

const PAGE_SIZE = 25;

// The views staff use every day get tabs; the rest sit behind "More".
const DAILY_VIEWS: OrderView[] = ['attention', 'to_ship', 'unpaid', 'shipped'];
const MORE_VIEWS: OrderView[] = ORDER_VIEWS.filter((item) => !DAILY_VIEWS.includes(item));

type PendingAction =
  | { kind: 'pay'; order: AdminOrder }
  | { kind: 'ship'; order: AdminOrder }
  | { kind: 'cancel'; order: AdminOrder }
  | { kind: 'unpay'; order: AdminOrder }
  | { kind: 'refund'; order: AdminOrder }
  | { kind: 'resolve'; order: AdminOrder; skipStock: boolean }
  | { kind: 'return'; order: AdminOrder; decision: 'approved' | 'declined' };

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

export default function OrdersPanel() {
  const { t } = useTranslation();
  // Today links here with ?view= (e.g. attention); otherwise orders to ship.
  const [searchParams] = useSearchParams();
  const viewParam = searchParams.get('view');
  const [view, setView] = useState<OrderView>(
    ORDER_VIEWS.includes(viewParam as OrderView) ? (viewParam as OrderView) : 'to_ship'
  );
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [action, setAction] = useState<PendingAction | null>(null);
  const [actionError, setActionError] = useState('');
  const debouncedSearch = useDebouncedValue(search);

  const ordersQuery = useAdminOrders({
    view,
    search: debouncedSearch,
    sort,
    page,
    pageSize: PAGE_SIZE,
  });
  const countsQuery = useOrderViewCounts();
  const updateStatus = useUpdateOrderStatus();
  const updatePayment = useUpdatePayment();
  const updateDeliveryCharge = useUpdateDeliveryCharge();
  const resolveAttention = useResolveAttention();
  const resolveReturn = useResolveReturn();
  const downloadReceipt = useDownloadReceipt();

  const orders = ordersQuery.data?.orders ?? [];
  const total = ordersQuery.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const loadError = ordersQuery.isError ? getErrorMessage(ordersQuery.error) : '';
  const submitting =
    updateStatus.isPending ||
    updatePayment.isPending ||
    updateDeliveryCharge.isPending ||
    resolveAttention.isPending;

  const run = async (task: () => Promise<unknown>) => {
    try {
      await task();
      setActionError('');
      setAction(null);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
      setAction(null);
    }
  };

  const changeView = (next: OrderView) => {
    setView(next);
    setPage(1);
  };

  const recordPayment = (
    order: AdminOrder,
    input: { method: PaymentMethod; deliveryCharge: number; note: string }
  ) =>
    run(async () => {
      if (input.deliveryCharge !== order.deliveryCharge) {
        await updateDeliveryCharge.mutateAsync({
          id: order._id,
          deliveryCharge: input.deliveryCharge,
        });
      }
      await updatePayment.mutateAsync({
        id: order._id,
        paymentStatus: 'paid',
        method: input.method,
        note: input.note || undefined,
      });
    });

  const getReceipt = async (order: AdminOrder) => {
    try {
      const blob = await downloadReceipt.mutateAsync(order._id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `receipt-${order.orderNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  const setStatus = (order: AdminOrder, status: AdminOrder['status']) =>
    run(() => updateStatus.mutateAsync({ id: order._id, status }));

  type OrderAction = {
    key: string;
    label: ReactNode;
    onClick: () => void;
    destructive?: boolean;
  };

  /** Every action this order allows right now, in the order staff would take them. */
  const actionsFor = (order: AdminOrder): OrderAction[] => {
    const paid = order.paymentStatus === 'paid';
    const open = order.status === 'placed' || order.status === 'packed';
    // Online orders that haven't been paid yet. The admin can still record a
    // payment that came in another way, or cancel one that's waiting.
    const unpaidOnline = order.status === 'awaiting_payment' || order.status === 'expired';
    // Cash on delivery ships unpaid; the cash is recorded once collected.
    const cod = order.paymentPlan === 'cod';
    const codCollectable = cod && (order.status === 'shipped' || order.status === 'delivered');
    const actions: (OrderAction | false)[] = [
      order.needsAttention && {
        key: 'resolve',
        label: t('admin.orders.resolve'),
        onClick: () => setAction({ kind: 'resolve', order, skipStock: false }),
      },
      (open || unpaidOnline || codCollectable) &&
        !paid && {
          key: 'pay',
          label: t('admin.orders.recordPayment'),
          onClick: () => setAction({ kind: 'pay', order }),
        },
      order.status === 'placed' && {
        key: 'pack',
        label: t('admin.orders.markPacked'),
        onClick: () => setStatus(order, 'packed'),
      },
      ((open && (paid || cod)) || order.status === 'returned') && {
        key: 'ship',
        label: order.status === 'returned' ? t('admin.orders.reship') : t('admin.orders.ship'),
        onClick: () => setAction({ kind: 'ship', order }),
      },
      order.status === 'shipped' && {
        key: 'delivered',
        label: t('admin.orders.markDelivered'),
        onClick: () => setStatus(order, 'delivered'),
      },
      order.status === 'shipped' && {
        key: 'returned',
        label: t('admin.orders.markReturned'),
        onClick: () => setStatus(order, 'returned'),
      },
      paid &&
        (order.status === 'cancelled' || order.status === 'returned') && {
          key: 'refund',
          label: t('admin.orders.markRefunded'),
          onClick: () => setAction({ kind: 'refund', order }),
        },
      order.paymentStatus !== 'unpaid' && {
        key: 'receipt',
        label: (
          <>
            <Download className="h-4 w-4" />
            {t('admin.orders.receipt')}
          </>
        ),
        onClick: () => void getReceipt(order),
      },
      (open || order.status === 'returned' || order.status === 'awaiting_payment') && {
        key: 'cancel',
        label: t('admin.orders.markCancelled'),
        onClick: () => setAction({ kind: 'cancel', order }),
        destructive: true,
      },
    ];
    return actions.filter((item): item is OrderAction => Boolean(item));
  };

  /**
   * The one thing to do next, shown on the row: fix a problem first, then
   * take the payment (unless it's cash on delivery), then pack, ship and
   * deliver. Cash on delivery is collected once it has been delivered.
   */
  const nextStepKey = (order: AdminOrder, actions: OrderAction[]): string | null => {
    const has = (key: string) => actions.some((item) => item.key === key);
    const cod = order.paymentPlan === 'cod';
    const sequence: string[] = [
      'resolve',
      ...(cod && order.status !== 'delivered' ? [] : ['pay']),
      'pack',
      'ship',
      'delivered',
      'pay',
      'refund',
    ];
    return sequence.find(has) ?? null;
  };

  // A row's next step is outlined in ember, not filled: a page of 25 orders
  // shouldn't be 25 solid blocks.
  const actionButton = (item: OrderAction, primary = false) => (
    <Button
      key={item.key}
      variant={item.destructive ? 'destructive-outline' : 'outline'}
      size="sm"
      onClick={item.onClick}
      className={primary ? 'border-ember/60 text-ember' : undefined}
    >
      {item.label}
    </Button>
  );

  return (
    <section>
      {/* Daily work as tabs; the archive views behind "More". */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-2" role="tablist">
          {DAILY_VIEWS.map((item) => {
            const count = countsQuery.data?.[item];
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={view === item}
                onClick={() => changeView(item)}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-2 rounded-sm border px-3 text-sm transition',
                  view === item
                    ? 'border-ember bg-ember/10 text-ember'
                    : 'border-border hover:bg-secondary',
                  item === 'attention' && count ? 'text-destructive' : ''
                )}
              >
                {t(`admin.orders.view.${item}`)}
                {count !== undefined && <span className="text-xs opacity-70">{count}</span>}
              </button>
            );
          })}
        </div>
        <SelectControl
          value={MORE_VIEWS.includes(view) ? view : ''}
          aria-label={t('admin.orders.moreViews')}
          onChange={(event) => {
            if (event.target.value) changeView(event.target.value as OrderView);
          }}
          className={cn(
            `h-9 w-auto cursor-pointer sm:!text-sm ${fieldClass(false)}`,
            MORE_VIEWS.includes(view) && '!border-ember text-ember'
          )}
        >
          <option value="" disabled>
            {t('admin.orders.moreViews')}
          </option>
          {MORE_VIEWS.map((item) => {
            const count = countsQuery.data?.[item];
            return (
              <option key={item} value={item}>
                {t(`admin.orders.view.${item}`)}
                {count !== undefined ? ` (${count})` : ''}
              </option>
            );
          })}
        </SelectControl>
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder={t('admin.orders.search')}
          wide
        />
        <SelectControl
          value={sort}
          onChange={(event) => setSort(event.target.value as 'newest' | 'oldest')}
          className={`h-11 cursor-pointer sm:!text-sm ${fieldClass(false)}`}
        >
          <option value="newest">{t('admin.orders.sortNewest')}</option>
          <option value="oldest">{t('admin.orders.sortOldest')}</option>
        </SelectControl>
      </div>

      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {loadError && (
        <RetryMessage
          message={loadError}
          onRetry={() => void ordersQuery.refetch()}
          retrying={ordersQuery.isFetching}
        />
      )}
      {ordersQuery.isPending && (
        <Table>
          <tbody>
            <TableSkeletonRows columns={6} />
          </tbody>
        </Table>
      )}
      {!ordersQuery.isPending && !loadError && orders.length === 0 && (
        <StatusMessage>
          {debouncedSearch.trim() ? t('admin.orders.noMatches') : t(`admin.orders.empty.${view}`)}
        </StatusMessage>
      )}
      {!ordersQuery.isPending && !loadError && orders.length === 0 && debouncedSearch.trim() && (
        <div className="mb-6 flex justify-center">
          <ClearSearchButton
            onClick={() => {
              setSearch('');
              setPage(1);
            }}
          />
        </div>
      )}

      {orders.length > 0 && (
        <Table>
          <TableHead>
            <tr>
              <Th>{t('admin.orders.order')}</Th>
              <Th>{t('admin.orders.items')}</Th>
              <Th>{t('admin.orders.customer')}</Th>
              <Th>{t('admin.orders.orderTotal')}</Th>
              <Th>{t('admin.admins.status')}</Th>
              <Th>{t('admin.admins.actions')}</Th>
            </tr>
          </TableHead>
          <tbody>
            {orders.map((order) => {
              const expanded = expandedId === order._id;
              const [firstItem, ...otherItems] = order.items;
              const actions = actionsFor(order);
              const nextKey = nextStepKey(order, actions);
              const next = actions.find((item) => item.key === nextKey);
              const others = actions.filter((item) => item.key !== nextKey);
              return (
                <Fragment key={order._id}>
                  <TableRow className={cn(order.needsAttention && 'bg-destructive/5')}>
                    <Td primary>
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : order._id)}
                        aria-expanded={expanded}
                        className="inline-flex items-center gap-1 text-left hover:text-ember"
                      >
                        {expanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                        {order.orderNumber}
                      </button>
                      <div className="text-xs opacity-65">{formatDate(order.createdAt)}</div>
                      {order.isLegacy && (
                        <div className="text-xs italic opacity-65">{t('admin.orders.legacy')}</div>
                      )}
                    </Td>
                    <Td label={t('admin.orders.items')}>
                      <div className="max-w-[220px] truncate max-md:max-w-[180px]">
                        {firstItem && `${firstItem.quantity} × ${firstItem.title}`}
                      </div>
                      {otherItems.length > 0 && (
                        <div className="text-xs opacity-65">
                          {t('admin.orders.moreItems', { count: otherItems.length })}
                        </div>
                      )}
                    </Td>
                    <Td label={t('admin.orders.customer')}>
                      <div>{order.customerName}</div>
                      <div className="text-xs opacity-65">
                        <a
                          href={telHref(order.customerPhone)}
                          className="tap-target hover:text-ember"
                        >
                          {order.customerPhone}
                        </a>
                      </div>
                      <div className="text-xs opacity-65">
                        {[
                          order.city,
                          order.state,
                          order.country !== HOME_COUNTRY ? countryName(order.country) : '',
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                    </Td>
                    <Td label={t('admin.orders.orderTotal')}>
                      <div>{formatPrice(order.total)}</div>
                      <div className="text-xs opacity-65">
                        {order.deliveryCharge === 0
                          ? t('admin.orders.freeDelivery')
                          : `${t('admin.orders.delivery')} ${formatPrice(order.deliveryCharge)}`}
                      </div>
                    </Td>
                    <Td label={t('admin.admins.status')}>
                      <div className="flex flex-col items-start gap-1.5 max-md:items-end">
                        <Badge tone={orderStatusTone(order.status)}>
                          {t(`admin.orders.status.${order.status}`)}
                        </Badge>
                        <span
                          className={cn(
                            'text-xs',
                            order.paymentStatus === 'paid' ? 'text-lake' : 'opacity-70'
                          )}
                        >
                          {t(`admin.orders.payment.${order.paymentStatus}`)}
                          {order.paymentPlan === 'cod' && ` · ${t('admin.orders.cod')}`}
                        </span>
                        {/* Extras that change how the parcel is packed or sent, each with
                            its name: there's no hover on a phone. */}
                        <OrderTags order={order} />
                        {/* A problem is flagged once: the row tint plus its reason. */}
                        {order.needsAttention && (
                          <span className="inline-flex max-w-56 items-start gap-1 text-xs text-destructive">
                            <AlertTriangle
                              aria-hidden="true"
                              className="mt-px h-3.5 w-3.5 shrink-0"
                            />
                            {order.attentionReason || t('admin.orders.needsAttention')}
                          </span>
                        )}
                      </div>
                    </Td>
                    <Td actions>
                      {next ? (
                        actionButton(next, true)
                      ) : (
                        <span className="text-xs opacity-65">{t('admin.orders.nothingToDo')}</span>
                      )}
                    </Td>
                  </TableRow>
                  {expanded && (
                    <tr className="border-b border-border/70 bg-secondary/40">
                      <td colSpan={6} className="px-4 py-4">
                        {others.length > 0 && (
                          <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border/60 pb-4">
                            <span className="me-1 text-sm opacity-65">
                              {t('admin.orders.moreActions')}
                            </span>
                            {others.map((item) => actionButton(item))}
                          </div>
                        )}
                        <OrderDetails
                          order={order}
                          onUnpay={() => setAction({ kind: 'unpay', order })}
                          onResolveSkip={() =>
                            setAction({ kind: 'resolve', order, skipStock: true })
                          }
                          onReturnDecision={(decision) =>
                            setAction({ kind: 'return', order, decision })
                          }
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </Table>
      )}

      {total > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="opacity-70">
            {t('admin.orders.pageOf', { page, pages: pageCount, total })}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              {t('admin.orders.previous')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pageCount}
              onClick={() => setPage(page + 1)}
            >
              {t('admin.orders.next')}
            </Button>
          </div>
        </div>
      )}

      {action?.kind === 'pay' && (
        <RecordPaymentDialog
          order={action.order}
          submitting={submitting}
          onCancel={() => setAction(null)}
          onConfirm={(input) => recordPayment(action.order, input)}
        />
      )}
      {action?.kind === 'ship' && (
        <ShipDialog
          order={action.order}
          submitting={submitting}
          onCancel={() => setAction(null)}
          onConfirm={(input) =>
            run(() =>
              updateStatus.mutateAsync({
                id: action.order._id,
                status: 'shipped',
                courier: input.courier,
                trackingNumber: input.trackingNumber,
                trackingUrl: input.trackingUrl || undefined,
              })
            )
          }
        />
      )}
      {action?.kind === 'cancel' && (
        <ConfirmOrderActionDialog
          title={t('admin.orders.cancelTitle', { number: action.order.orderNumber })}
          message={
            action.order.paymentStatus === 'paid'
              ? t('admin.orders.cancelPaidMessage')
              : t('admin.orders.cancelMessage')
          }
          confirmLabel={t('admin.orders.markCancelled')}
          destructive
          submitting={submitting}
          onCancel={() => setAction(null)}
          onConfirm={(note) =>
            run(() =>
              updateStatus.mutateAsync({
                id: action.order._id,
                status: 'cancelled',
                note: note || undefined,
              })
            )
          }
        />
      )}
      {action?.kind === 'return' && (
        <ConfirmOrderActionDialog
          title={t(
            action.decision === 'approved'
              ? 'admin.orders.returnApproveTitle'
              : 'admin.orders.returnDeclineTitle',
            { number: action.order.orderNumber }
          )}
          message={t(
            action.decision === 'approved'
              ? 'admin.orders.returnApproveMessage'
              : 'admin.orders.returnDeclineMessage'
          )}
          confirmLabel={t(
            action.decision === 'approved'
              ? 'admin.orders.returnApprove'
              : 'admin.orders.returnDecline'
          )}
          destructive={action.decision === 'declined'}
          submitting={submitting}
          onCancel={() => setAction(null)}
          onConfirm={(note) =>
            run(() =>
              resolveReturn.mutateAsync({
                id: action.order._id,
                decision: action.decision,
                note: note || undefined,
              })
            )
          }
        />
      )}
      {action?.kind === 'unpay' && (
        <ConfirmOrderActionDialog
          title={t('admin.orders.unpayTitle')}
          message={t('admin.orders.unpayMessage')}
          confirmLabel={t('admin.orders.markUnpaid')}
          destructive
          submitting={submitting}
          onCancel={() => setAction(null)}
          onConfirm={(note) =>
            run(() =>
              updatePayment.mutateAsync({
                id: action.order._id,
                paymentStatus: 'unpaid',
                note: note || undefined,
              })
            )
          }
        />
      )}
      {action?.kind === 'refund' && (
        <ConfirmOrderActionDialog
          title={t('admin.orders.refundTitle')}
          message={
            action.order.gateway?.paymentId
              ? t('admin.orders.refundOnlineMessage')
              : t('admin.orders.refundMessage', { amount: formatPrice(action.order.total) })
          }
          confirmLabel={
            action.order.gateway?.paymentId
              ? t('admin.orders.refundOnline')
              : t('admin.orders.markRefunded')
          }
          amount={
            action.order.gateway?.paymentId
              ? {
                  max: action.order.total,
                  label: t('admin.orders.refundAmount'),
                  hint: t('admin.orders.refundAmountHint'),
                }
              : undefined
          }
          submitting={submitting}
          onCancel={() => setAction(null)}
          onConfirm={(note, refundAmount) =>
            run(() =>
              updatePayment.mutateAsync({
                id: action.order._id,
                paymentStatus: 'refunded',
                note: note || undefined,
                refundAmount,
              })
            )
          }
        />
      )}
      {action?.kind === 'resolve' && (
        <ConfirmOrderActionDialog
          title={t('admin.orders.resolveTitle')}
          message={
            action.skipStock
              ? t('admin.orders.resolveSkipMessage')
              : action.order.stockPending
                ? t('admin.orders.resolveStockMessage')
                : (action.order.attentionReason ?? '')
          }
          confirmLabel={t('admin.orders.resolve')}
          submitting={submitting}
          onCancel={() => setAction(null)}
          onConfirm={(note) =>
            run(() =>
              resolveAttention.mutateAsync({
                id: action.order._id,
                skipStock: action.skipStock,
                note: note || undefined,
              })
            )
          }
        />
      )}
    </section>
  );
}

function OrderDetails({
  order,
  onUnpay,
  onResolveSkip,
  onReturnDecision,
}: {
  order: AdminOrder;
  onUnpay: () => void;
  onResolveSkip: () => void;
  onReturnDecision: (decision: 'approved' | 'declined') => void;
}) {
  const { t } = useTranslation();
  const { shipment } = order;

  return (
    <div className="grid gap-6 text-sm md:grid-cols-3">
      <div>
        <h3 className="mb-2 text-sm opacity-65">{t('admin.orders.items')}</h3>
        <ul className="space-y-1">
          {/* By position: two personalized lines can be for the same product. */}
          {order.items.map((item, index) => (
            <li key={index}>
              <div className="flex justify-between gap-3">
                <span>
                  {item.quantity} × {item.title}
                  {item.subtitle && <span className="opacity-65"> — {item.subtitle}</span>}
                </span>
                <span>{formatPrice(item.lineTotal)}</span>
              </div>
              {item.personalization && (
                <OrderPersonalization
                  personalization={item.personalization}
                  itemTitle={item.title}
                  orderNumber={order.orderNumber}
                  admin
                  className="mb-3 mt-1.5"
                />
              )}
            </li>
          ))}
        </ul>
        <div className="mt-2 space-y-0.5 border-t border-border pt-2 opacity-80">
          <div className="flex justify-between">
            <span>{t('admin.orders.subtotal')}</span>
            <span>{formatPrice(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between">
              <span>
                {order.couponCode
                  ? t('cart.discountWithCode', { code: order.couponCode })
                  : t('cart.discount')}
              </span>
              <span>−{formatPrice(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>
              {t('admin.orders.delivery')}
              {order.deliverySpeed === 'express' && ` (${t('admin.orders.express')})`}
            </span>
            <span>{formatPrice(order.deliveryCharge)}</span>
          </div>
          {order.codFee > 0 && (
            <div className="flex justify-between">
              <span>{t('cart.codFee')}</span>
              <span>{formatPrice(order.codFee)}</span>
            </div>
          )}
          {order.giftWrapFee > 0 && (
            <div className="flex justify-between">
              <span>{t('gift.wrapRow')}</span>
              <span>{formatPrice(order.giftWrapFee)}</span>
            </div>
          )}
          {order.giftCardAmount > 0 && (
            <div className="flex justify-between">
              <span>{t('giftCard.row', { code: order.giftCardCode })}</span>
              <span>−{formatPrice(order.giftCardAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-ember">
            <span>{t('admin.orders.orderTotal')}</span>
            <span>{formatPrice(order.total)}</span>
          </div>
        </div>
        {order.attentionReason && (
          <div className="mt-3 rounded-sm border border-destructive/40 p-2 text-destructive">
            {order.attentionReason}
            {order.stockPending && (
              <button
                type="button"
                onClick={onResolveSkip}
                className="mt-1 block text-xs underline"
              >
                {t('admin.orders.resolveWithoutStock')}
              </button>
            )}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm opacity-65">{t('admin.orders.deliverTo')}</h3>
        <p>{order.customerName}</p>
        <p className="opacity-80">
          <a href={telHref(order.customerPhone)} className="tap-target hover:text-ember">
            {order.customerPhone}
          </a>
          {order.customerAltPhone && (
            <>
              {' / '}
              <a href={telHref(order.customerAltPhone)} className="tap-target hover:text-ember">
                {order.customerAltPhone}
              </a>
            </>
          )}
        </p>
        {order.customerEmail && (
          <p className="opacity-80">
            <a
              href={`mailto:${order.customerEmail}`}
              className="tap-target break-all hover:text-ember"
            >
              {order.customerEmail}
            </a>
          </p>
        )}
        <p className="mt-1 opacity-80">
          {order.addressLine}, {order.locality}, {order.city}, {regionLine(order)}
        </p>
        {order.note && (
          <p className="mt-2 italic opacity-80">
            {t('admin.orders.customerNote')}: {order.note}
          </p>
        )}
        {(order.giftWrap || order.giftNote) && (
          <div className="mt-3 rounded-sm border border-gold/50 bg-gold/10 p-3">
            <p className="flex items-center gap-1.5 text-sm text-accent">
              <Gift className="h-3.5 w-3.5" />
              {order.giftWrap ? t('gift.adminWrap') : t('gift.adminNoteOnly')}
            </p>
            {order.giftNote && (
              <p className="mt-1.5 whitespace-pre-line italic">“{order.giftNote}”</p>
            )}
          </div>
        )}
        {order.returnRequest && (
          <div className="mt-3 rounded-sm border border-ember/40 p-3">
            <p className="text-sm text-ember">
              {t(`admin.orders.returnStatus.${order.returnRequest.status}`)}
            </p>
            <p className="mt-1">{t(`returns.reason.${order.returnRequest.reason}`)}</p>
            {order.returnRequest.details && (
              <p className="mt-1 whitespace-pre-line italic opacity-80">
                {order.returnRequest.details}
              </p>
            )}
            {order.returnRequest.resolutionNote && (
              <p className="mt-1 text-xs opacity-70">{order.returnRequest.resolutionNote}</p>
            )}
            {order.returnRequest.status === 'requested' && (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => onReturnDecision('approved')}>
                  {t('admin.orders.returnApprove')}
                </Button>
                <Button
                  variant="destructive-outline"
                  size="sm"
                  onClick={() => onReturnDecision('declined')}
                >
                  {t('admin.orders.returnDecline')}
                </Button>
              </div>
            )}
          </div>
        )}
        {(shipment.courier || shipment.trackingNumber) && (
          <div className="mt-3">
            <p>
              {shipment.courier}
              {shipment.trackingNumber && ` · ${shipment.trackingNumber}`}
            </p>
            {httpUrlOrNull(shipment.trackingUrl) && (
              <a
                href={httpUrlOrNull(shipment.trackingUrl)!}
                target="_blank"
                rel="noreferrer"
                className="text-ember hover:opacity-80"
              >
                {t('admin.orders.trackParcel')}
              </a>
            )}
          </div>
        )}
        {order.paymentStatus === 'paid' &&
          (order.status === 'placed' || order.status === 'packed') && (
            <button type="button" onClick={onUnpay} className="mt-3 text-xs underline opacity-70">
              {t('admin.orders.markUnpaid')}
            </button>
          )}
      </div>

      <div>
        <h3 className="mb-2 text-sm opacity-65">{t('admin.orders.timeline')}</h3>
        <ul className="space-y-1.5">
          {[
            ...order.statusHistory.map((entry) => ({
              at: entry.at,
              text: `${t(`admin.orders.status.${entry.status}`)}${entry.note ? ` — ${entry.note}` : ''}`,
              by: entry.byEmail,
            })),
            ...order.internalNotes.map((note) => ({
              at: note.at,
              text: note.text,
              by: note.byEmail,
            })),
          ]
            .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
            .map((entry, index) => (
              <li key={index}>
                <span className="opacity-65">{formatDateTime(entry.at)}</span> · {entry.text}
                {entry.by && <span className="text-xs opacity-65"> ({entry.by})</span>}
              </li>
            ))}
        </ul>
      </div>
    </div>
  );
}

/** Gift, personalized, express and abroad as small icons, so the status cell stays short. */
function OrderTags({ order }: { order: AdminOrder }) {
  const { t } = useTranslation();
  const tags = [
    order.items.some((item) => item.personalization) && {
      key: 'personalized',
      icon: PenLine,
      label: t('personalization.included'),
      tone: 'text-accent',
    },
    (order.giftWrap || order.giftNote) && {
      key: 'gift',
      icon: Gift,
      label: t('gift.badge'),
      tone: 'text-accent',
    },
    order.deliverySpeed === 'express' && {
      key: 'express',
      icon: Zap,
      label: t('admin.orders.express'),
      tone: 'text-ember',
    },
    order.deliveryRegion === 'international' && {
      key: 'abroad',
      icon: Globe,
      label: t('admin.orders.international'),
      tone: 'text-lake',
    },
  ].filter(Boolean) as { key: string; icon: typeof Gift; label: string; tone: string }[];
  if (tags.length === 0) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {tags.map(({ key, icon: Icon, label, tone }) => (
        <span key={key} className={`inline-flex items-center gap-1 text-xs ${tone}`}>
          <Icon aria-hidden="true" className="h-3.5 w-3.5" />
          {label}
        </span>
      ))}
    </span>
  );
}
