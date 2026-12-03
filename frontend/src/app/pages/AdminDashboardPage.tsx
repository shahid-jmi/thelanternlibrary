import { useState, type ReactNode } from 'react';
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
import LanternMark from '@/app/components/LanternMark';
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
import { RailDivider, RailItem, SideDrawer, SideRail } from '@/app/components/SideRail';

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

// Each sidebar group has a brand colour for its icons and the page header,
// so the sections are told apart at a glance.
const GROUP_TONES = {
  sales: { text: 'text-ember', tile: 'bg-ember/10 text-ember', dot: 'bg-ember' },
  catalog: { text: 'text-lake', tile: 'bg-lake/12 text-lake', dot: 'bg-lake' },
  content: { text: 'text-accent', tile: 'bg-gold/15 text-accent', dot: 'bg-gold' },
  store: {
    text: 'text-[var(--icon-color)]',
    tile: 'bg-primary/10 text-primary',
    dot: 'bg-primary',
  },
} as const;
type GroupTone = (typeof GROUP_TONES)[keyof typeof GROUP_TONES];

// Sidebar sections, in display order.
const NAV_GROUPS: { labelKey: string; tone: GroupTone; tabs: DashboardTab[] }[] = [
  { labelKey: 'admin.nav.group.sales', tone: GROUP_TONES.sales, tabs: ['orders', 'customers'] },
  {
    labelKey: 'admin.nav.group.catalog',
    tone: GROUP_TONES.catalog,
    tabs: ['books', 'products', 'categories', 'stock'],
  },
  {
    labelKey: 'admin.nav.group.content',
    tone: GROUP_TONES.content,
    tabs: ['gatherings', 'testimonials', 'gallery'],
  },
  { labelKey: 'admin.nav.group.store', tone: GROUP_TONES.store, tabs: ['settings'] },
];

const toneOf = (id: DashboardTab) =>
  NAV_GROUPS.find((group) => group.tabs.includes(id))?.tone ?? GROUP_TONES.store;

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
 * section on the right. On small screens a slim icon rail stays fixed down
 * the side; its menu button expands the full sidebar over the page.
 */
export default function AdminDashboardPage() {
  const { t, i18n } = useTranslation();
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
  // A dot on the rail's menu button when any section has something waiting.
  const needsAction = Object.values(badges).some((badge) => badge && badge.count > 0);
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebar = (
    <SidebarContent
      tab={tab}
      badges={badges}
      label={label}
      isSuperAdmin={isSuperAdmin}
      logout={logout}
    />
  );
  const TabIcon = TAB_ICONS[tab];
  const tabTone = toneOf(tab);
  const today = new Date().toLocaleDateString(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    // On small screens the content starts after the 3.5rem rail.
    <main className="mx-auto max-w-[96rem] py-8 pe-4 ps-[4.5rem] sm:pe-6 sm:ps-20 lg:px-8">
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        {/* Icon rail + expanded sidebar (mobile / tablet) */}
        <AdminNavRail
          tab={tab}
          badges={badges}
          label={label}
          isSuperAdmin={isSuperAdmin}
          logout={logout}
          needsAction={needsAction}
          onExpand={() => setMenuOpen(true)}
          expanded={menuOpen}
        />
        <SideDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          label={t('admin.nav.adminPanel')}
          closeLabel={t('admin.nav.closeMenu')}
        >
          {sidebar}
        </SideDrawer>

        {/* Sidebar (desktop) */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col overflow-y-auto rounded-md border border-border bg-card p-3 shadow-[0_1px_2px_rgba(46,26,8,0.05),0_8px_24px_rgba(46,26,8,0.06)]">
            {sidebar}
          </div>
        </aside>

        <div className="min-w-0">
          <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${tabTone.tile}`}
              >
                <TabIcon className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.18em] opacity-50">
                  {t('admin.dashboard.heading')}
                </p>
                <h1 className="mt-1 text-3xl leading-none tracking-[0.02em]">{label(tab)}</h1>
              </div>
            </div>
            <p className="text-sm italic opacity-60">{today}</p>
          </header>

          <DashboardStats />

          {PANELS[tab]()}
        </div>
      </div>
    </main>
  );
}

/** The sidebar's contents: brand, grouped sections and account actions. */
function SidebarContent({
  tab,
  badges,
  label,
  isSuperAdmin,
  logout,
}: {
  tab: DashboardTab;
  badges: Partial<Record<DashboardTab, { count: number; urgent: boolean }>>;
  label: (id: DashboardTab) => string;
  isSuperAdmin: boolean;
  logout: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <div className="mb-4 flex items-center gap-3 border-b border-border/70 px-3 pb-4 pt-2">
        <LanternMark className="h-9 w-auto shrink-0 text-ember" />
        <div className="min-w-0">
          <p className="truncate text-sm leading-tight">{t('admin.nav.brand')}</p>
          <p className="text-[11px] uppercase tracking-[0.18em] opacity-55">
            {t('admin.nav.adminPanel')}
          </p>
        </div>
      </div>
      <nav aria-label={t('admin.nav.adminPanel')} className="flex flex-col gap-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.labelKey}>
            <p className="mb-1 flex items-center gap-2 px-3 text-[11px] font-medium uppercase tracking-[0.12em]">
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${group.tone.dot}`} />
              <span className="opacity-50">{t(group.labelKey)}</span>
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.tabs.map((id) => (
                <li key={id}>
                  <NavItem
                    id={id}
                    label={label(id)}
                    active={tab === id}
                    badge={badges[id]}
                    iconClass={group.tone.text}
                  />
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
    </>
  );
}

/**
 * Small screens: the section icons as an always-visible rail fixed to the
 * screen edge (no footer on admin pages). Groups keep their colours and are
 * split by coloured dots; Orders/Stock counts become dots on their icons.
 */
function AdminNavRail({
  tab,
  badges,
  label,
  isSuperAdmin,
  logout,
  needsAction,
  expanded,
  onExpand,
}: {
  tab: DashboardTab;
  badges: Partial<Record<DashboardTab, { count: number; urgent: boolean }>>;
  label: (id: DashboardTab) => string;
  isSuperAdmin: boolean;
  logout: () => void;
  needsAction: boolean;
  expanded: boolean;
  onExpand: () => void;
}) {
  const { t } = useTranslation();
  return (
    <SideRail
      label={t('admin.nav.adminPanel')}
      expandLabel={t('admin.nav.menu')}
      expanded={expanded}
      onExpand={onExpand}
      attention={needsAction}
      className="fixed bottom-0 start-0 top-[var(--header-h,4rem)]"
      footer={
        <>
          {isSuperAdmin && (
            <RailItem icon={Users} to="/admin/admins" label={t('admin.nav.manageAdmins')} />
          )}
          <RailItem
            icon={KeyRound}
            to="/admin/change-password"
            label={t('admin.dashboard.changePassword')}
          />
          <RailItem
            icon={LogOut}
            onClick={logout}
            label={t('admin.dashboard.logout')}
            destructive
          />
        </>
      }
    >
      {NAV_GROUPS.map((group) => (
        <div key={group.labelKey} className="flex flex-col items-center gap-1">
          <RailDivider className={group.tone.dot} />
          {group.tabs.map((id) => {
            const badge = badges[id];
            const hasBadge = Boolean(badge && badge.count > 0);
            return (
              <RailItem
                key={id}
                icon={TAB_ICONS[id]}
                to={`?tab=${id}`}
                label={hasBadge ? `${label(id)} (${badge!.count})` : label(id)}
                active={tab === id}
                toneClass={group.tone.text}
                dot={hasBadge ? (badge!.urgent ? 'urgent' : 'info') : null}
              />
            );
          })}
        </div>
      ))}
    </SideRail>
  );
}

function NavItem({
  id,
  label,
  active,
  badge,
  iconClass,
}: {
  id: DashboardTab;
  label: string;
  active: boolean;
  badge?: { count: number; urgent: boolean };
  /** The group's colour, for the icon when the item isn't selected. */
  iconClass: string;
}) {
  const Icon = TAB_ICONS[id];
  return (
    <Link
      to={`?tab=${id}`}
      aria-current={active ? 'page' : undefined}
      className={`relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
        active
          ? 'bg-primary text-primary-foreground shadow-[inset_3px_0_0_var(--ember)] rtl:shadow-[inset_-3px_0_0_var(--ember)]'
          : 'hover:bg-secondary hover:translate-x-0.5 rtl:hover:-translate-x-0.5'
      }`}
    >
      <Icon className={`h-4 w-4 shrink-0 ${active ? '' : iconClass}`} />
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
