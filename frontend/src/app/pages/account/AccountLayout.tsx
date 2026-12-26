import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Heart, LogOut, MapPin, Package, ShieldCheck, UserRound } from 'lucide-react';
import { useCustomer } from '@/app/auth/CustomerContext';
import { cn } from '@/app/lib/cn';
import PageFrame, { InsideLayoutFrame } from '@/app/components/PageFrame';
import { RailDivider, RailItem, SideDrawer, SideRail } from '@/app/components/SideRail';
import { useWishlist } from '@/app/wishlist/WishlistContext';
import { usePageMeta } from '@/app/lib/usePageMeta';
import Loader from '@/app/components/Loader';

export const TABS = ['orders', 'addresses', 'profile', 'security'] as const;
export type AccountTab = (typeof TABS)[number];

/** The tab named in the URL, or Orders. */
export const accountTabOf = (value: string | null): AccountTab =>
  TABS.includes(value as AccountTab) ? (value as AccountTab) : 'orders';

/**
 * The frame around the signed-in account pages (/account, a single order and
 * the wishlist): the icon rail on phones and tablets — expanding into the full
 * sidebar — and the sidebar on desktop, with the page beside them. A single
 * order lights up Orders. Signed out (a guest's wishlist) it adds nothing.
 */
export default function AccountLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const onWishlist = pathname === '/wishlist';
  // Parent effects run after the page's, so this title is the one that sticks.
  usePageMeta({ title: onWishlist ? t('wishlist.title') : t('account.title'), noindex: true });
  const { customer, logout, isLoading } = useCustomer();
  const { count: wishlistCount } = useWishlist();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [menuOpen, setMenuOpen] = useState(false);
  const tab: AccountTab | null = onWishlist
    ? null
    : pathname.startsWith('/account/orders/')
      ? 'orders'
      : accountTabOf(searchParams.get('tab'));

  // A stored session is still being checked (only the wishlist gets here
  // without RequireCustomer): wait, so the page doesn't draw full width and
  // then jump when the sidebar arrives.
  if (!customer && isLoading) {
    return (
      <PageFrame compact>
        <Loader />
      </PageFrame>
    );
  }
  if (!customer) return <Outlet />;

  const select = (item: AccountTab) => navigate(`/account?tab=${item}`);

  return (
    <PageFrame>
      {/* Small screens: the icon rail runs down the page edge beside the
          content (pulled out of the frame's padding), sticky under the header,
          and stops where the account content ends so it never covers the
          footer. */}
      <div className="-my-10 -ms-4 flex sm:-ms-6 lg:m-0 lg:block">
        <SideRail
          label={t('account.title')}
          expandLabel={t('account.menu')}
          expanded={menuOpen}
          onExpand={() => setMenuOpen(true)}
          className="sticky top-[var(--header-h,4rem)] h-[calc(100dvh-var(--header-h,4rem))] shrink-0 self-start"
          footer={<RailItem icon={LogOut} onClick={logout} label={t('account.signOut')} />}
        >
          <RailDivider className="bg-ember" />
          <div className="flex flex-col items-center gap-1">
            {TABS.map((item) => (
              <RailItem
                key={item}
                icon={TAB_ICONS[item]}
                label={t(`account.tab.${item}`)}
                onClick={() => select(item)}
                active={tab === item}
                activeClass={RAIL_ACTIVE}
                toneClass={TAB_TONES[item].text}
              />
            ))}
          </div>
          <RailDivider className="bg-border" />
          <RailItem
            icon={Heart}
            to="/wishlist"
            label={t('account.tab.wishlist')}
            toneClass="text-ember"
            active={onWishlist}
            activeClass={RAIL_ACTIVE}
            dot={wishlistCount > 0 ? 'info' : null}
          />
        </SideRail>
        <SideDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          label={t('account.title')}
          closeLabel={t('account.closeMenu')}
        >
          <AccountSidebarContent tab={tab} onSelect={select} />
        </SideDrawer>

        <div className="min-w-0 flex-1 py-10 ps-4 sm:ps-6 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8 lg:p-0">
          {/* Sidebar (desktop) */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 flex flex-col rounded-sm border border-border bg-card p-3 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.05*var(--shadow-k))),0_8px_24px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k)))]">
              <AccountSidebarContent tab={tab} onSelect={select} />
            </div>
          </aside>

          <div className="min-w-0">
            <InsideLayoutFrame.Provider value={true}>
              <Outlet />
            </InsideLayoutFrame.Provider>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}

export const TAB_ICONS = {
  orders: Package,
  addresses: MapPin,
  profile: UserRound,
  security: ShieldCheck,
};

// The rail's selected section: the same ember tint as the desktop sidebar.
const RAIL_ACTIVE =
  'bg-ember/10 text-ember shadow-[inset_3px_0_0_var(--ember)] rtl:shadow-[inset_-3px_0_0_var(--ember)]';

/**
 * The account sidebar: who's signed in, the sections, the wishlist and Sign
 * Out. Shown beside the page on desktop and in the rail's slide-out panel on
 * small screens.
 */
function AccountSidebarContent({
  tab,
  onSelect,
}: {
  /** The selected section; null on the wishlist. */
  tab: AccountTab | null;
  onSelect: (tab: AccountTab) => void;
}) {
  const { t, i18n } = useTranslation();
  const { customer, logout } = useCustomer();
  const { count: wishlistCount } = useWishlist();
  const onWishlist = tab === null;
  if (!customer) return null;
  return (
    <>
      {/* Who's signed in, as the library's reader's card: a ruled heading
          with the card's number, the reader's name, and since when. */}
      <div className="rounded-[2px] border border-border bg-background/50 px-3 pb-3 pt-2.5 shadow-[inset_0_1px_2px_rgb(var(--shadow-ink)/calc(0.05*var(--shadow-k)))]">
        <div className="flex items-baseline justify-between gap-2 text-xs tracking-caps text-ember [font-variant-caps:all-small-caps]">
          <span>{t('account.readerCard')}</span>
          <span dir="ltr" className="tabular-nums opacity-80">
            № {customer._id.slice(-4).toUpperCase()}
          </span>
        </div>
        <div aria-hidden="true" className="mt-1.5 space-y-[2px]">
          <div className="h-px bg-ember/50" />
          <div className="h-px bg-ember/50" />
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Avatar name={customer.name} />
          <div className="min-w-0">
            <p className="truncate">{customer.name}</p>
            <p className="truncate text-xs opacity-70">{customer.email}</p>
          </div>
        </div>
        <p className="mt-2.5 border-t border-dotted border-border pt-2 text-xs italic opacity-70">
          {t('account.readerSince', {
            date: new Date(customer.createdAt).toLocaleDateString(
              i18n.language === 'ur' ? 'ur-IN' : 'en-IN',
              { month: 'long', year: 'numeric' }
            ),
          })}
        </p>
      </div>
      <nav aria-label={t('account.title')} className="flex flex-col gap-0.5 pt-3">
        {TABS.map((item) => {
          const Icon = TAB_ICONS[item];
          const active = tab === item;
          return (
            <button
              key={item}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelect(item)}
              className={cn(
                'flex items-center gap-3 rounded-sm px-3 py-2.5 text-start text-sm transition',
                active ? RAIL_ACTIVE : 'hover:bg-secondary'
              )}
            >
              <Icon className={cn('h-4 w-4 shrink-0', !active && TAB_TONES[item].text)} />
              {t(`account.tab.${item}`)}
            </button>
          );
        })}
        <div className="mt-2 border-t border-border/70 pt-2">
          <Link
            to="/wishlist"
            aria-current={onWishlist ? 'page' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm transition',
              onWishlist ? RAIL_ACTIVE : 'hover:bg-secondary'
            )}
          >
            <Heart className={cn('h-4 w-4 shrink-0', !onWishlist && 'text-ember')} />
            <span className="flex-1">{t('account.tab.wishlist')}</span>
            {wishlistCount > 0 && (
              <span className="min-w-5 rounded-full bg-secondary px-1.5 py-0.5 text-center text-[12px] leading-none">
                {wishlistCount > 99 ? '99+' : wishlistCount}
              </span>
            )}
          </Link>
        </div>
      </nav>
      <div className="mt-3 border-t border-border pt-3">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-sm opacity-70 transition hover:bg-secondary hover:opacity-100"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {t('account.signOut')}
        </button>
      </div>
    </>
  );
}

// One brand colour per section, like the admin sidebar groups.
export const TAB_TONES: Record<AccountTab, { text: string }> = {
  orders: { text: 'text-ember' },
  addresses: { text: 'text-lake' },
  profile: { text: 'text-accent' },
  security: { text: 'text-[var(--icon-color)]' },
};

/** Initials in an ember disc — a little warmth beside the customer's name. */
export function Avatar({ name }: { name: string }) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '?';
  return (
    <span
      aria-hidden="true"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ember text-base tracking-wide text-ember-foreground shadow-[inset_0_0_0_2px_rgba(255,255,255,0.15)]"
    >
      {initials}
    </span>
  );
}
