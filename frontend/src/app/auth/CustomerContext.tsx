import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { setCustomerUnauthorizedHandler } from '@/app/api/client';
import {
  getMe,
  loginCustomer,
  logoutCustomerSession,
  registerCustomer,
  signInWithGoogle,
  verifyEmailCode,
} from '@/app/api/customer';
import type {
  Customer,
  CustomerSession,
  EmailCodeRequired,
  SignInIntent,
  SocialSignInResult,
} from '@/app/api/types';
import {
  CUSTOMER_TOKEN_KEY,
  clearCustomerToken,
  getCustomerToken,
  setCustomerToken,
} from '@/app/auth/customerStorage';
import { clearCheckoutDraft } from '@/app/cart/checkoutDraft';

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
  /**
   * Signs in, or, for an account whose email isn't confirmed yet, comes back
   * with "verify_email": a code has been emailed for verifyCode.
   */
  login: (email: string, password: string) => Promise<Customer | EmailCodeRequired>;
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
  }) => Promise<EmailCodeRequired>;
  /** The code from the confirmation email: confirms it and signs in. */
  verifyCode: (email: string, code: string) => Promise<Customer>;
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

  // Every tab shares one sign-in: signing out, or in as someone else, in one
  // tab does the same in the others. Otherwise a tab left open keeps acting
  // for the old account (and its cart) after the browser has moved on.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      // A null key: storage was cleared altogether.
      if (event.key !== CUSTOMER_TOKEN_KEY && event.key !== null) return;
      const token = event.key === null ? null : event.newValue;
      if (token) {
        setCustomerToken(token);
        setHasToken(true);
        void queryClient.invalidateQueries({ queryKey: customerKeys.all });
      } else {
        clearCustomerToken();
        setHasToken(false);
        queryClient.removeQueries({ queryKey: customerKeys.all });
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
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
        const result = await loginCustomer(email, password);
        if ('status' in result) return result;
        applySession(result);
        return result.customer;
      },
      async loginWithGoogle(credential, intent) {
        const result = await signInWithGoogle(credential, intent);
        if (result.status === 'signed_in') applySession(result);
        return result;
      },
      register: registerCustomer,
      async verifyCode(email, code) {
        const session = await verifyEmailCode(email, code);
        applySession(session);
        return session.customer;
      },
      logout() {
        const token = getCustomerToken();
        if (token) void logoutCustomerSession(token);
        clearCustomerToken();
        // The checkout form's saved name, phone and address go too.
        clearCheckoutDraft();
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
