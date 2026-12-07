import type { ComponentType } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, Clock3, Package, Wallet } from 'lucide-react';
import { useAdminBooks } from '@/app/queries/books';
import { useAdminProducts } from '@/app/queries/products';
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
  /** Pulse a dot when the number needs action (orders waiting to ship). */
  alert?: boolean;
}) {
  const style = STAT_STYLES[color];
  return (
    <Link
      to={to}
      className={`group relative flex flex-col items-start gap-3 overflow-hidden rounded-sm border border-border bg-card bg-gradient-to-br ${style.glow} to-transparent to-60% p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5 shadow-[0_1px_2px_rgba(46,26,8,0.05)] transition duration-200 hover:-translate-y-0.5 hover:border-ember/40 hover:shadow-[0_2px_4px_rgba(46,26,8,0.06),0_12px_26px_rgba(46,26,8,0.1)]`}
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
        <p className="mt-2 text-[11px] uppercase leading-snug tracking-label opacity-60 sm:truncate">
          {label}
        </p>
      </div>
    </Link>
  );
}

export default function DashboardStats() {
  const { t } = useTranslation();
  const booksQuery = useAdminBooks();
  const productsQuery = useAdminProducts();
  const dashboardQuery = useAdminDashboard();

  const books = booksQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const dashboard = dashboardQuery.data;

  return (
    <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <StatCard
        icon={BookOpen}
        label={t('admin.dashboard.stats.books')}
        value={String(books.length)}
        color="lake"
        loading={booksQuery.isPending}
        to="?tab=books"
      />
      <StatCard
        icon={Package}
        label={t('admin.dashboard.stats.products')}
        value={String(products.length)}
        color="ember"
        loading={productsQuery.isPending}
        to="?tab=products"
      />
      <StatCard
        icon={Clock3}
        label={t('admin.dashboard.stats.toShip')}
        value={String(dashboard?.orders.toShip ?? 0)}
        color="gold"
        loading={dashboardQuery.isPending}
        to="?tab=orders"
        alert={(dashboard?.orders.toShip ?? 0) > 0}
      />
      <StatCard
        icon={Wallet}
        label={t('admin.dashboard.stats.revenueMonth')}
        value={formatPrice(dashboard?.revenue.thisMonth ?? 0)}
        color="ink"
        loading={dashboardQuery.isPending}
        to="?tab=orders"
      />
    </div>
  );
}
