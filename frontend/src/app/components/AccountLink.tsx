import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { UserRound, UserRoundCheck } from 'lucide-react';
import { useCustomer } from '@/app/auth/CustomerContext';
import HoverLabel from '@/app/components/HoverLabel';

/**
 * Header account icon: a plain link, the same on every screen size. Signed in
 * it opens /account (where the sections and Sign Out live); signed out it goes
 * to sign-in, which comes back to /account afterwards.
 */
export default function AccountLink({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const { isSignedIn, isLoading } = useCustomer();
  const { pathname } = useLocation();
  const onAccount = pathname === '/account' || pathname.startsWith('/account/orders');

  return (
    <HoverLabel label={t(isSignedIn ? 'account.title' : 'account.signIn')}>
      <Link
        // While a stored session is still being checked, /account shows a loader
        // and then the account (or sends to sign-in), so no form flashes.
        to={isSignedIn || isLoading ? '/account' : '/account/login'}
        onClick={onNavigate}
        aria-label={t(isSignedIn ? 'account.title' : 'account.signIn')}
        aria-current={onAccount ? 'page' : undefined}
        // Borderless, like the theme toggle: only the cart keeps a frame, so it
        // stands out as the one to find. Signed in, the icon gains a tick
        // (an ember frame read as "selected" and competed with the cart).
        className="relative tap-44 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm transition hover:bg-secondary sm:h-9 sm:w-9"
      >
        {isSignedIn ? (
          <UserRoundCheck className="h-4 w-4 text-ember" />
        ) : (
          <UserRound className="h-4 w-4 text-[var(--icon-color)]" />
        )}
      </Link>
    </HoverLabel>
  );
}
