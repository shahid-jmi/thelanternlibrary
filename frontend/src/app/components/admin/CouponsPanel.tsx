import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Plus, TicketPercent, Trash2 } from 'lucide-react';
import type { AdminCoupon } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminCoupons, useDeleteCoupon } from '@/app/queries/coupons';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import { couponState, describeDiscount, type CouponState } from '@/app/lib/coupons';
import { formatPrice } from '@/app/lib/format';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { Button, EditLink } from '@/app/components/ui';

const STATE_STYLES: Record<CouponState, string> = {
  active: 'bg-ember text-ember-foreground',
  scheduled: 'bg-lake/15 text-lake',
  expired: 'border border-border opacity-70',
  used_up: 'border border-border opacity-70',
  off: 'border border-border opacity-70',
};

/** Discount codes customers type at checkout. */
export default function CouponsPanel() {
  const { t, i18n } = useTranslation();
  const [actionError, setActionError] = useState('');
  const { confirm, dialog } = useConfirm();
  const couponsQuery = useAdminCoupons();
  const deleteCoupon = useDeleteCoupon();
  const coupons = couponsQuery.data ?? [];
  const loadError = couponsQuery.isError ? getErrorMessage(couponsQuery.error) : '';
  const error = actionError || loadError;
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
        <Link
          to="/admin/coupons/new"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-sm bg-primary px-5 text-sm text-primary-foreground transition hover:opacity-90 sm:h-10"
        >
          <Plus className="h-4 w-4" />
          {t('admin.coupons.add')}
        </Link>
      </div>

      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {couponsQuery.isPending && <Loader label={t('admin.coupons.loading')} />}

      {!couponsQuery.isPending && !loadError && coupons.length === 0 && (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-sm border border-dashed border-border px-6 py-14 text-center">
          <TicketPercent className="h-8 w-8 text-accent" strokeWidth={1.25} />
          <p className="max-w-sm text-sm italic opacity-70">{t('admin.coupons.empty')}</p>
        </div>
      )}

      <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {coupons.map((coupon) => {
          const state = couponState(coupon);
          return (
            <li
              key={coupon._id}
              className="flex flex-col rounded-sm border border-border bg-card p-5"
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="truncate font-mono text-lg tracking-wider">{coupon.code}</p>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] ${STATE_STYLES[state]}`}
                >
                  {t(`admin.coupons.state.${state}`)}
                </span>
              </div>
              <p className="text-ember">{describeDiscount(coupon, t)}</p>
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
              <div className="mt-4 flex flex-wrap gap-2">
                <EditLink to={`/admin/coupons/${coupon._id}/edit`} />
                <Button variant="destructive-outline" size="sm" onClick={() => remove(coupon)}>
                  <Trash2 className="h-4 w-4" />
                  {t('admin.dashboard.delete')}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {dialog}
    </section>
  );
}
