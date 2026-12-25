import { useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { KeyRound, LogOut, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/app/auth/AuthContext';
import { useAdminDashboard } from '@/app/queries/orders';
import { Logo } from '@/app/components/Logo';
import { InsideLayoutFrame } from '@/app/components/PageFrame';
import { RailDivider, RailItem, SideDrawer, SideRail } from '@/app/components/SideRail';
import {
  NAV_GROUPS,
  TAB_ICONS,
  adminNavTarget,
  dashboardTabUrl,
  type AdminNavTarget,
  type DashboardTab,
} from '@/app/components/admin/adminNav';
import { usePageMeta } from '@/app/lib/usePageMeta';

type Badges = Partial<Record<DashboardTab, { count: number; urgent: boolean }>>;

/**
 * The frame around every signed-in admin page: the grouped sidebar on desktop,
 * the icon rail (expanding into the same sidebar) on small screens, and the
 * page beside it. The entry for the current page is highlighted — a dashboard
 * tab, the section an add/edit form belongs to, or an account page.
 *
 * During a forced password change (first sign-in) there is nowhere else to go
 * yet, so the page shows on its own.
 */
export default function AdminLayout() {
  const { t } = useTranslation();
  const { isSuperAdmin, logout, mustChangePassword } = useAuth();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const current = adminNavTarget(pathname, searchParams.get('tab'));
  const [menuOpen, setMenuOpen] = useState(false);
  const label = (id: DashboardTab) => t(`admin.dashboard.tab.${id}`);
  const section =
    current === 'admins'
      ? t('admin.admins.title')
      : current === 'password'
        ? t('admin.changePassword.title')
        : current && label(current);
  usePageMeta({
    title: section ? `${section} · ${t('nav.admin')}` : t('nav.admin'),
    noindex: true,
  });

  // Small counts beside sections that need action. Shares its cache with the
  // dashboard's stat cards, so this costs no extra request there.
  const dashboard = useAdminDashboard({ enabled: !mustChangePassword }).data;
  const badges: Badges = {
    orders: {
      count: dashboard?.orders.toShip ?? 0,
      urgent: (dashboard?.orders.needsAttention ?? 0) > 0,
    },
    stock: {
      count: (dashboard?.stock.lowStock ?? 0) + (dashboard?.stock.outOfStock ?? 0),
      urgent: (dashboard?.stock.outOfStock ?? 0) > 0,
    },
    reviews: { count: dashboard?.reviews?.toApprove ?? 0, urgent: false },
  };
  // A dot on the rail's menu button when any section has something waiting.
  const needsAction = Object.values(badges).some((badge) => badge && badge.count > 0);

  if (mustChangePassword) return <Outlet />;

  const sidebar = (
    <SidebarContent
      current={current}
      badges={badges}
      label={label}
      isSuperAdmin={isSuperAdmin}
      logout={logout}
    />
  );

  return (
    // On small screens the content starts after the 3.5rem rail.
    <main className="mx-auto max-w-[96rem] py-8 pe-4 ps-[4.5rem] sm:pe-6 sm:ps-20 lg:px-8">
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        {/* Icon rail + expanded sidebar (mobile / tablet) */}
        <AdminNavRail
          current={current}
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
          <div className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col overflow-y-auto rounded-md border border-border bg-card p-3 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.05*var(--shadow-k))),0_8px_24px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k)))]">
            {sidebar}
          </div>
        </aside>

        <div className="min-w-0">
          <InsideLayoutFrame.Provider value={true}>
            <Outlet />
          </InsideLayoutFrame.Provider>
        </div>
      </div>
    </main>
  );
}

/** The sidebar's contents: brand, grouped sections and account actions. */
function SidebarContent({
  current,
  badges,
  label,
  isSuperAdmin,
  logout,
}: {
  current: AdminNavTarget;
  badges: Badges;
  label: (id: DashboardTab) => string;
  isSuperAdmin: boolean;
  logout: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Link
        to={dashboardTabUrl('books')}
        className="mb-4 flex flex-col items-start gap-2 border-b border-border/70 px-3 pb-4 pt-2"
      >
        {/* The shop's own logo, big enough to read, with "Admin panel" under it. */}
        <Logo className="h-16! sm:h-16! lg:h-16!" />
        <p className="text-[12px] uppercase leading-tight tracking-[0.18em] opacity-65">
          {t('admin.nav.adminPanel')}
        </p>
      </Link>
      <nav aria-label={t('admin.nav.adminPanel')} className="flex flex-col gap-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.labelKey}>
            <p className="mb-1 flex items-center gap-2 px-3 text-[12px] font-medium uppercase tracking-[0.12em]">
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${group.tone.dot}`} />
              <span className="opacity-65">{t(group.labelKey)}</span>
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.tabs.map((id) => (
                <li key={id}>
                  <NavItem
                    id={id}
                    label={label(id)}
                    active={current === id}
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
          <AccountLink to="/admin/admins" icon={Users} active={current === 'admins'}>
            {t('admin.nav.manageAdmins')}
          </AccountLink>
        )}
        <AccountLink to="/admin/change-password" icon={KeyRound} active={current === 'password'}>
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
  current,
  badges,
  label,
  isSuperAdmin,
  logout,
  needsAction,
  expanded,
  onExpand,
}: {
  current: AdminNavTarget;
  badges: Badges;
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
            <RailItem
              icon={Users}
              to="/admin/admins"
              label={t('admin.nav.manageAdmins')}
              active={current === 'admins'}
            />
          )}
          <RailItem
            icon={KeyRound}
            to="/admin/change-password"
            label={t('admin.dashboard.changePassword')}
            active={current === 'password'}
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
                to={dashboardTabUrl(id)}
                label={hasBadge ? `${label(id)} (${badge!.count})` : label(id)}
                active={current === id}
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
      to={dashboardTabUrl(id)}
      aria-current={active ? 'page' : undefined}
      className={`relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
        active ? ACTIVE_ITEM : 'hover:bg-secondary hover:translate-x-0.5 rtl:hover:-translate-x-0.5'
      }`}
    >
      <Icon className={`h-4 w-4 shrink-0 ${active ? '' : iconClass}`} />
      <span className="flex-1 truncate">{label}</span>
      {badge && badge.count > 0 && (
        <span
          className={`min-w-5 rounded-full px-1.5 py-1 text-center text-[12px] leading-none tabular-nums ${
            badge.urgent
              ? 'bg-destructive text-white'
              : active
                ? 'bg-primary-foreground/20'
                : 'bg-ember/15 font-medium text-ember'
          }`}
        >
          {badge.count > 99 ? '99+' : badge.count}
        </span>
      )}
    </Link>
  );
}

const ACTIVE_ITEM =
  'bg-primary text-primary-foreground shadow-[inset_3px_0_0_var(--ember)] rtl:shadow-[inset_-3px_0_0_var(--ember)]';

function AccountLink({
  to,
  icon: Icon,
  active,
  children,
}: {
  to: string;
  icon: LucideIcon;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
        active ? ACTIVE_ITEM : 'opacity-80 hover:bg-secondary hover:opacity-100'
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {children}
    </Link>
  );
}
