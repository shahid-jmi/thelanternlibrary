import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  CalendarHeart,
  Boxes,
  ClipboardList,
  Images,
  KeyRound,
  LogOut,
  MessageSquareQuote,
  Package,
  Settings,
  Tags,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/app/auth/AuthContext';
import { useAdminDashboard } from '@/app/queries/orders';
import BooksPanel from '@/app/components/admin/BooksPanel';
import ProductsPanel from '@/app/components/admin/ProductsPanel';
import CategoriesPanel from '@/app/components/admin/CategoriesPanel';
import OrdersPanel from '@/app/components/admin/OrdersPanel';
import GalleryPanel from '@/app/components/admin/GalleryPanel';
import TestimonialsPanel from '@/app/components/admin/TestimonialsPanel';
import GatheringsPanel from '@/app/components/admin/GatheringsPanel';
import DashboardStats from '@/app/components/admin/DashboardStats';
import StockPanel from '@/app/components/admin/StockPanel';
import CustomersPanel from '@/app/components/admin/CustomersPanel';
import SettingsPanel from '@/app/components/admin/SettingsPanel';

const DASHBOARD_TABS = [
  'books',
  'products',
  'categories',
  'orders',
  'stock',
  'customers',
  'gallery',
  'testimonials',
  'gatherings',
  'settings',
] as const;
type DashboardTab = (typeof DASHBOARD_TABS)[number];

const isDashboardTab = (value: string | null): value is DashboardTab =>
  DASHBOARD_TABS.includes(value as DashboardTab);

const TAB_ICONS: Record<DashboardTab, LucideIcon> = {
  books: BookOpen,
  products: Package,
  categories: Tags,
  orders: ClipboardList,
  stock: Boxes,
  customers: UserRound,
  gallery: Images,
  testimonials: MessageSquareQuote,
  gatherings: CalendarHeart,
  settings: Settings,
};

// Sidebar sections, in display order.
const NAV_GROUPS: { labelKey: string; tabs: DashboardTab[] }[] = [
  { labelKey: 'admin.nav.group.sales', tabs: ['orders', 'customers'] },
  { labelKey: 'admin.nav.group.catalog', tabs: ['books', 'products', 'categories', 'stock'] },
  { labelKey: 'admin.nav.group.content', tabs: ['gatherings', 'testimonials', 'gallery'] },
  { labelKey: 'admin.nav.group.store', tabs: ['settings'] },
];

const PANELS: Record<DashboardTab, () => ReactNode> = {
  books: () => <BooksPanel />,
  products: () => <ProductsPanel />,
  categories: () => <CategoriesPanel />,
  orders: () => <OrdersPanel />,
  stock: () => <StockPanel />,
  customers: () => <CustomersPanel />,
  gallery: () => <GalleryPanel />,
  testimonials: () => <TestimonialsPanel />,
  gatherings: () => <GatheringsPanel />,
  settings: () => <SettingsPanel />,
};

/**
 * Admin home: a grouped sidebar on the left (sticky on desktop), the current
 * section on the right. On small screens the sidebar collapses into a
 * scrollable row of section chips above the content. Admin-only, so it leans
 * on plain, dense admin conventions rather than the storefront's styling.
 */
export default function AdminDashboardPage() {
  const { t } = useTranslation();
  const { isSuperAdmin, logout } = useAuth();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: DashboardTab = isDashboardTab(tabParam) ? tabParam : 'books';

  // Small counts beside sections that need action. Shares its cache with the
  // stat cards, so this costs no extra request.
  const dashboard = useAdminDashboard().data;
  const badges: Partial<Record<DashboardTab, { count: number; urgent: boolean }>> = {
    orders: {
      count: dashboard?.orders.toShip ?? 0,
      urgent: (dashboard?.orders.needsAttention ?? 0) > 0,
    },
    stock: {
      count: (dashboard?.stock.lowStock ?? 0) + (dashboard?.stock.outOfStock ?? 0),
      urgent: (dashboard?.stock.outOfStock ?? 0) > 0,
    },
  };

  const label = (id: DashboardTab) => t(`admin.dashboard.tab.${id}`);

  return (
    <main className="mx-auto max-w-[96rem] px-4 py-8 sm:px-6 lg:px-8">
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        {/* Sidebar (desktop) */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col overflow-y-auto rounded-md border border-border bg-card p-3">
            <p className="px-3 pb-3 pt-1 text-xs uppercase tracking-[0.18em] opacity-50">
              {t('admin.nav.adminPanel')}
            </p>
            <nav aria-label={t('admin.nav.adminPanel')} className="flex flex-col gap-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.labelKey}>
                  <p className="mb-1 px-3 text-[11px] font-medium uppercase tracking-[0.12em] opacity-45">
                    {t(group.labelKey)}
                  </p>
                  <ul className="flex flex-col gap-0.5">
                    {group.tabs.map((id) => (
                      <li key={id}>
                        <NavItem id={id} label={label(id)} active={tab === id} badge={badges[id]} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>

            <div className="mt-5 flex flex-col gap-0.5 border-t border-border pt-3">
              {isSuperAdmin && (
                <AccountLink to="/admin/admins" icon={Users}>
                  {t('admin.nav.manageAdmins')}
                </AccountLink>
              )}
              <AccountLink to="/admin/change-password" icon={KeyRound}>
                {t('admin.dashboard.changePassword')}
              </AccountLink>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-destructive opacity-80 transition hover:bg-destructive/10 hover:opacity-100"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                {t('admin.dashboard.logout')}
              </button>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          {/* Section switcher + account actions (mobile / tablet) */}
          <div className="mb-6 lg:hidden">
            <div className="mb-3 flex flex-wrap gap-2">
              {isSuperAdmin && (
                <AccountLink to="/admin/admins" icon={Users} compact>
                  {t('admin.nav.manageAdmins')}
                </AccountLink>
              )}
              <AccountLink to="/admin/change-password" icon={KeyRound} compact>
                {t('admin.dashboard.changePassword')}
              </AccountLink>
              <button
                type="button"
                onClick={logout}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm text-destructive"
              >
                <LogOut className="h-4 w-4" />
                {t('admin.dashboard.logout')}
              </button>
            </div>
            <nav
              aria-label={t('admin.nav.adminPanel')}
              className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6"
            >
              {NAV_GROUPS.flatMap((group) => group.tabs).map((id) => {
                const Icon = TAB_ICONS[id];
                const active = tab === id;
                return (
                  <Link
                    key={id}
                    to={`?tab=${id}`}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm transition ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card hover:bg-secondary'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label(id)}
                  </Link>
                );
              })}
            </nav>
          </div>

          <header className="mb-6">
            <p className="text-xs uppercase tracking-[0.18em] opacity-50">
              {t('admin.dashboard.heading')}
            </p>
            <h1 className="mt-1 text-3xl tracking-[0.02em]">{label(tab)}</h1>
          </header>

          <DashboardStats />

          {PANELS[tab]()}
        </div>
      </div>
    </main>
  );
}

function NavItem({
  id,
  label,
  active,
  badge,
}: {
  id: DashboardTab;
  label: string;
  active: boolean;
  badge?: { count: number; urgent: boolean };
}) {
  const Icon = TAB_ICONS[id];
  return (
    <Link
      to={`?tab=${id}`}
      aria-current={active ? 'page' : undefined}
      className={`relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
        active
          ? 'bg-primary text-primary-foreground'
          : 'opacity-80 hover:bg-secondary hover:opacity-100'
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {badge && badge.count > 0 && (
        <span
          className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] leading-none ${
            badge.urgent
              ? 'bg-destructive text-white'
              : active
                ? 'bg-primary-foreground/20'
                : 'bg-secondary'
          }`}
        >
          {badge.count > 99 ? '99+' : badge.count}
        </span>
      )}
    </Link>
  );
}

function AccountLink({
  to,
  icon: Icon,
  compact = false,
  children,
}: {
  to: string;
  icon: LucideIcon;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className={
        compact
          ? 'inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm'
          : 'flex items-center gap-3 rounded-md px-3 py-2 text-sm opacity-80 transition hover:bg-secondary hover:opacity-100'
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      {children}
    </Link>
  );
}
