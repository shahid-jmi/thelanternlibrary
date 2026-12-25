import type { ComponentType } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Boxes, Clock3, Star, Wallet } from 'lucide-react';
import { useAdminDashboard } from '@/app/queries/orders';
import { formatPrice } from '@/app/lib/format';

// Brand colours, one per card, matching the sidebar groups they link to.
const STAT_STYLES = {
  lake: { icon: 'bg-lake/12 text-lake', bar: 'bg-lake', glow: 'from-lake/10' },
  ember: { icon: 'bg-ember/10 text-ember', bar: 'bg-ember', glow: 'from-ember/10' },
  gold: { icon: 'bg-gold/15 text-accent', bar: 'bg-gold', glow: 'from-gold/15' },
  ink: { icon: 'bg-primary/10 text-primary', bar: 'bg-primary', glow: 'from-primary/[0.07]' },
} as const;

function StatCard({
  icon: Icon,
  label,
  value,
  color,
  loading,
  to,
  alert = false,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: keyof typeof STAT_STYLES;
  loading: boolean;
  /** The section this number comes from. */
  to: string;
  /** Pulse a dot when the number needs action (orders to ship, items sold out). */
  alert?: boolean;
}) {
  const style = STAT_STYLES[color];
  return (
    <Link
      to={to}
      className={`group relative flex flex-col items-start gap-3 overflow-hidden rounded-sm border border-border bg-card bg-gradient-to-br ${style.glow} to-transparent to-60% p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.05*var(--shadow-k)))] transition duration-200 hover:-translate-y-0.5 hover:border-ember/40 hover:shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_12px_26px_rgb(var(--shadow-ink)/calc(0.1*var(--shadow-k)))]`}
    >
      <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-[3px] ${style.bar}`} />
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition sm:h-12 sm:w-12 group-hover:scale-105 ${style.icon}`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        {loading ? (
          <div className="shimmer h-7 w-14 rounded-sm" />
        ) : (
          <p className="flex items-center gap-2 text-3xl leading-none tabular-nums">
            {value}
            {alert && (
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ember opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-ember" />
              </span>
            )}
          </p>
        )}
        <p className="mt-2 text-[12px] uppercase leading-snug tracking-label opacity-65 sm:truncate">
          {label}
        </p>
      </div>
    </Link>
  );
}

/**
 * The four numbers above every dashboard tab, leading with what needs doing:
 * orders to ship, items running low, reviews waiting, then the month's
 * revenue. Catalogue counts live beside each table's search instead.
 */
export default function DashboardStats() {
  const { t } = useTranslation();
  const dashboardQuery = useAdminDashboard();
  const dashboard = dashboardQuery.data;
  const loading = dashboardQuery.isPending;

  const toShip = dashboard?.orders.toShip ?? 0;
  const lowStock = (dashboard?.stock.lowStock ?? 0) + (dashboard?.stock.outOfStock ?? 0);
  const toApprove = dashboard?.reviews?.toApprove ?? 0;

  return (
    <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <StatCard
        icon={Clock3}
        label={t('admin.dashboard.stats.toShip')}
        value={String(toShip)}
        color="ember"
        loading={loading}
        to="?tab=orders"
        alert={toShip > 0}
      />
      <StatCard
        icon={Boxes}
        label={t('admin.dashboard.stats.lowStock')}
        value={String(lowStock)}
        color="lake"
        loading={loading}
        to="?tab=stock"
        alert={(dashboard?.stock.outOfStock ?? 0) > 0}
      />
      <StatCard
        icon={Star}
        label={t('admin.dashboard.stats.toApprove')}
        value={String(toApprove)}
        color="gold"
        loading={loading}
        to="?tab=reviews"
      />
      <StatCard
        icon={Wallet}
        label={t('admin.dashboard.stats.revenueMonth')}
        value={formatPrice(dashboard?.revenue.thisMonth ?? 0)}
        color="ink"
        loading={loading}
        to="?tab=reports"
      />
    </div>
  );
}
