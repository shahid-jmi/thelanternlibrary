import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { LogOut, MapPin, Package, UserRound } from 'lucide-react';
import { useCustomer } from '@/app/auth/CustomerContext';

const ITEMS = [
  { tab: 'orders', icon: Package },
  { tab: 'addresses', icon: MapPin },
  { tab: 'profile', icon: UserRound },
] as const;

const triggerClass =
  'relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border transition hover:bg-secondary sm:h-9 sm:w-9';

/**
 * Header account icon. Signed out it is a plain link to sign in. Signed in it
 * opens a small menu with the same sections as the account sidebar: on hover
 * for a mouse (where a click goes straight to the account page), and on tap
 * for touch and keyboard.
 */
export default function AccountMenu({ onOpen }: { onOpen?: () => void }) {
  const { t } = useTranslation();
  const { customer, isSignedIn, logout } = useCustomer();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const lastPointer = useRef<string>('');
  const menuId = useId();

  // Close on navigation (including tab changes), outside press and Escape.
  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  if (!isSignedIn) {
    return (
      <Link
        to="/account/login"
        onClick={onOpen}
        className={`${triggerClass} border-border`}
        aria-label={t('account.signIn')}
      >
        <UserRound className="h-4 w-4 text-[var(--icon-color)]" />
      </Link>
    );
  }

  const show = () => {
    window.clearTimeout(closeTimer.current);
    if (!open) onOpen?.();
    setOpen(true);
  };
  // A short delay stops the menu snapping shut while the cursor crosses the
  // gap between the icon and the panel.
  const hideSoon = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 150);
  };

  const activeTab =
    pathname === '/account' ? (new URLSearchParams(search).get('tab') ?? 'orders') : null;

  return (
    <div
      ref={rootRef}
      className="relative"
      onPointerEnter={(event) => event.pointerType === 'mouse' && show()}
      onPointerLeave={(event) => event.pointerType === 'mouse' && hideSoon()}
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        type="button"
        className={`${triggerClass} border-ember`}
        aria-label={t('account.title')}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onPointerDown={(event) => {
          lastPointer.current = event.pointerType;
        }}
        onClick={() => {
          const pointer = lastPointer.current;
          lastPointer.current = '';
          if (pointer === 'mouse') {
            navigate('/account');
            return;
          }
          if (open) setOpen(false);
          else show();
        }}
      >
        <UserRound className="h-4 w-4 text-[var(--icon-color)]" />
      </button>
      {open && (
        <div id={menuId} className="absolute end-0 top-full z-50 pt-3">
          <div className="w-60 rounded-sm border border-border bg-background/95 p-1.5 shadow-[0_2px_4px_rgba(46,26,8,0.08),0_12px_28px_rgba(46,26,8,0.14)] backdrop-blur-md">
            <div className="mb-1 border-b border-border/70 px-3 pb-2.5 pt-2">
              <p className="text-[11px] uppercase tracking-[0.18em] opacity-50">
                {t('account.title')}
              </p>
              <p className="mt-1 truncate text-sm">{customer?.name}</p>
              <p className="truncate text-xs opacity-60">{customer?.email}</p>
            </div>
            <ul>
              {ITEMS.map(({ tab, icon: Icon }) => {
                const current = activeTab === tab;
                return (
                  <li key={tab}>
                    <Link
                      to={`/account?tab=${tab}`}
                      aria-current={current ? 'page' : undefined}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm transition hover:bg-secondary hover:text-ember ${
                        current ? 'bg-secondary text-ember' : ''
                      }`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 ${current ? 'text-ember' : 'text-[var(--icon-color)] opacity-80'}`}
                      />
                      {t(`account.tab.${tab}`)}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-1 border-t border-border/70 pt-1">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  logout();
                }}
                className="flex w-full items-center gap-2.5 rounded-sm px-3 py-2 text-sm text-destructive opacity-80 transition hover:bg-destructive/10 hover:opacity-100"
              >
                <LogOut aria-hidden="true" className="h-4 w-4 shrink-0" />
                {t('account.signOut')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
