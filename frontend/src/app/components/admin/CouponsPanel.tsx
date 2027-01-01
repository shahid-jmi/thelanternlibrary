import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/AuthContext';
import { TicketPercent, Trash2 } from 'lucide-react';
import type { AdminCoupon } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminCoupons, useDeleteCoupon } from '@/app/queries/coupons';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import SearchField from '@/app/components/admin/SearchField';
import AdminPager from '@/app/components/admin/AdminPager';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import { couponState, describeDiscount, type CouponState } from '@/app/lib/coupons';
import { formatPrice } from '@/app/lib/format';
import StatusMessage from '@/app/components/StatusMessage';
import { Button, EditLink } from '@/app/components/ui';
import AddLink from '@/app/components/admin/AddLink';
import EmptyPanel from '@/app/components/admin/EmptyPanel';
import { CardListSkeleton } from '@/app/components/Skeletons';
import RetryMessage from '@/app/components/RetryMessage';

const STATE_STYLES: Record<CouponState, string> = {
  active: 'bg-ember text-ember-foreground',
  scheduled: 'bg-lake/15 text-lake',
  expired: 'border border-border opacity-70',
  used_up: 'border border-border opacity-70',
  off: 'border border-border opacity-70',
};

export default function CouponsPanel() {
  const { t, i18n } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const [actionError, setActionError] = useState('');
  const { confirm, dialog } = useConfirm();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);
  // The search runs on the server, over every coupon.
  const couponsQuery = useAdminCoupons({ page, search: debouncedSearch.trim() || undefined });
  const deleteCoupon = useDeleteCoupon();
  const coupons = couponsQuery.data?.items ?? [];
  const total = couponsQuery.data?.total ?? 0;
  const searching = Boolean(debouncedSearch.trim());
  const loadError = couponsQuery.isError ? getErrorMessage(couponsQuery.error) : '';
  const confirmedDelete = useConfirmedDelete(deleteCoupon, confirm, setActionError);
  const dateFormat = new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const remove = (coupon: AdminCoupon) =>
    confirmedDelete(coupon._id, t('admin.coupons.deleteConfirm', { code: coupon.code }));

  return (
    <section>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm opacity-70">{t('admin.coupons.hint')}</p>
        {isSuperAdmin && <AddLink to="/admin/coupons/new">{t('admin.coupons.add')}</AddLink>}
      </div>
      {!isSuperAdmin && <StatusMessage>{t('admin.coupons.readOnly')}</StatusMessage>}
      <SearchField
        value={search}
        onChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        placeholder={t('admin.coupons.search')}
        className="mt-4 w-full max-w-xs"
      />

      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {loadError && (
        <RetryMessage
          message={loadError}
          onRetry={() => void couponsQuery.refetch()}
          retrying={couponsQuery.isFetching}
        />
      )}
      {couponsQuery.isPending && (
        <CardListSkeleton
          label={t('admin.coupons.loading')}
          className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          cardClassName="h-16"
        />
      )}

      {!couponsQuery.isPending && !loadError && total === 0 && searching && (
        <p className="mt-6 text-sm opacity-70">{t('admin.dashboard.noResults')}</p>
      )}
      {!couponsQuery.isPending && !loadError && total === 0 && !searching && (
        <EmptyPanel
          icon={TicketPercent}
          className="mt-6"
          action={
            isSuperAdmin && <AddLink to="/admin/coupons/new">{t('admin.coupons.add')}</AddLink>
          }
        >
          {t('admin.coupons.empty')}
        </EmptyPanel>
      )}

      <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {coupons.map((coupon) => {
          const state = couponState(coupon);
          return (
            <li
              key={coupon._id}
              className="flex min-w-0 flex-col rounded-sm border border-border bg-card p-5"
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="truncate font-mono text-lg tracking-wider">{coupon.code}</p>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] uppercase tracking-[0.14em] ${STATE_STYLES[state]}`}
                >
                  {t(`admin.coupons.state.${state}`)}
                </span>
              </div>
              <p className="text-ember">
                {describeDiscount(coupon, t)}
                {coupon.showInPopup && (
                  <span className="ms-2 rounded-full bg-gold/15 px-2 py-0.5 align-middle text-[12px] text-accent">
                    {t('admin.coupons.showInPopupTag')}
                  </span>
                )}
              </p>
              {coupon.description && (
                <p className="mt-1 text-sm italic opacity-75">{coupon.description}</p>
              )}
              <dl className="mt-3 flex-1 space-y-1 text-xs opacity-75">
                <div>
                  {t('admin.coupons.used', {
                    count: coupon.usedCount,
                    limit: coupon.usageLimit ?? '∞',
                  })}
                  {coupon.oncePerCustomer && ` · ${t('admin.coupons.oncePerCustomerShort')}`}
                  {coupon.firstOrderOnly && ` · ${t('admin.coupons.firstOrderOnlyShort')}`}
                  {coupon.signedInOnly && ` · ${t('admin.coupons.signedInOnlyShort')}`}
                </div>
                {coupon.minSubtotal !== null && (
                  <div>
                    {t('admin.coupons.minShort', { amount: formatPrice(coupon.minSubtotal) })}
                  </div>
                )}
                {(coupon.startsAt || coupon.endsAt) && (
                  <div>
                    {coupon.startsAt ? dateFormat.format(new Date(coupon.startsAt)) : '…'} –{' '}
                    {coupon.endsAt ? dateFormat.format(new Date(coupon.endsAt)) : '…'}
                  </div>
                )}
              </dl>
              {isSuperAdmin && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <EditLink to={`/admin/coupons/${coupon._id}/edit`} />
                  <Button variant="destructive-outline" size="sm" onClick={() => remove(coupon)}>
                    <Trash2 className="h-4 w-4" />
                    {t('admin.dashboard.delete')}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {dialog}
      <AdminPager
        page={page}
        total={total}
        pageSize={couponsQuery.data?.pageSize ?? 25}
        busy={couponsQuery.isFetching}
        onPage={setPage}
      />
    </section>
  );
}
