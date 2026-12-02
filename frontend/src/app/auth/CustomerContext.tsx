import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { setCustomerUnauthorizedHandler } from '@/app/api/client';
import { getMe, loginCustomer, registerCustomer, signInWithGoogle } from '@/app/api/customer';
import type { Customer, CustomerSession, SignInIntent, SocialSignInResult } from '@/app/api/types';
import { clearCustomerToken, getCustomerToken, setCustomerToken } from '@/app/auth/customerStorage';

export const customerKeys = {
  all: ['customer'] as const,
  me: ['customer', 'me'] as const,
  orders: (page: number) => ['customer', 'orders', page] as const,
  order: (id: string) => ['customer', 'order', id] as const,
};

interface CustomerContextValue {
  customer: Customer | null;
  isSignedIn: boolean;
  /** True while a stored session is being checked on page load. */
  isLoading: boolean;
  login: (email: string, password: string) => Promise<Customer>;
  /** Signs in (or up) with a Google ID token from the Google button. */
  /**
   * Google sign-in. Signs in when it can; from the sign-in page an unknown
   * account comes back as "no_account" for the customer to confirm.
   */
  loginWithGoogle: (credential: string, intent: SignInIntent) => Promise<SocialSignInResult>;
  register: (payload: {
    email: string;
    password: string;
    name: string;
    phone?: string;
  }) => Promise<Customer>;
  logout: () => void;
  /** Store a fresh session (after a password change) or updated profile. */
  applySession: (session: CustomerSession) => void;
  setCustomer: (customer: Customer) => void;
}

const CustomerContext = createContext<CustomerContextValue | null>(null);

export function CustomerProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState(() => Boolean(getCustomerToken()));

  const meQuery = useQuery({
    queryKey: customerKeys.me,
    queryFn: getMe,
    enabled: hasToken,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    setCustomerUnauthorizedHandler(() => {
      setHasToken(false);
      queryClient.removeQueries({ queryKey: customerKeys.all });
    });
    return () => setCustomerUnauthorizedHandler(null);
  }, [queryClient]);

  const value = useMemo<CustomerContextValue>(() => {
    const applySession = (session: CustomerSession) => {
      setCustomerToken(session.token);
      setHasToken(true);
      queryClient.setQueryData(customerKeys.me, session.customer);
    };
    const customer = hasToken ? (meQuery.data ?? null) : null;

    return {
      customer,
      isSignedIn: customer !== null,
      isLoading: hasToken && meQuery.isPending,
      async login(email, password) {
        const session = await loginCustomer(email, password);
        applySession(session);
        return session.customer;
      },
      async loginWithGoogle(credential, intent) {
        const result = await signInWithGoogle(credential, intent);
        if (result.status === 'signed_in') applySession(result);
        return result;
      },
      async register(payload) {
        const session = await registerCustomer(payload);
        applySession(session);
        return session.customer;
      },
      logout() {
        clearCustomerToken();
        setHasToken(false);
        queryClient.removeQueries({ queryKey: customerKeys.all });
      },
      applySession,
      setCustomer(next) {
        queryClient.setQueryData(customerKeys.me, next);
      },
    };
  }, [hasToken, meQuery.data, meQuery.isPending, queryClient]);

  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

/** Like useCustomer, but null outside a <CustomerProvider> (e.g. in tests). */
export function useOptionalCustomer(): CustomerContextValue | null {
  return useContext(CustomerContext);
}

export function useCustomer(): CustomerContextValue {
  const context = useContext(CustomerContext);
  if (!context) throw new Error('useCustomer must be used inside <CustomerProvider>');
  return context;
}
