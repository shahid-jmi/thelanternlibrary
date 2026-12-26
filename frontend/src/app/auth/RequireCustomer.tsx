import { Navigate, Outlet, useLocation } from 'react-router';
import { PageSkeleton } from '@/app/components/Skeletons';
import { useCustomer } from '@/app/auth/CustomerContext';

export default function RequireCustomer() {
  const { isSignedIn, isLoading } = useCustomer();
  const location = useLocation();

  if (isLoading) {
    return <PageSkeleton compact />;
  }

  if (!isSignedIn) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/account/login?next=${next}`} replace />;
  }

  return <Outlet />;
}

/** Only allow redirects back into this site after signing in. */
export function safeNext(value: string | null, fallback = '/account'): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : fallback;
}
