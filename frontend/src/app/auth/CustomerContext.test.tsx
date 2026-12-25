import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const getMe = vi.hoisted(() => vi.fn());
vi.mock('@/app/api/customer', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getMe,
}));

const { CustomerProvider, useCustomer } = await import('@/app/auth/CustomerContext');
const { CUSTOMER_TOKEN_KEY, clearCustomerToken, getCustomerToken, setCustomerToken } =
  await import('@/app/auth/customerStorage');

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <CustomerProvider>{children}</CustomerProvider>
  </QueryClientProvider>
);

// What another tab's sign-in or sign-out looks like from this one.
const otherTab = (newValue: string | null) => {
  if (newValue) localStorage.setItem(CUSTOMER_TOKEN_KEY, newValue);
  else localStorage.removeItem(CUSTOMER_TOKEN_KEY);
  window.dispatchEvent(new StorageEvent('storage', { key: CUSTOMER_TOKEN_KEY, newValue }));
};

afterEach(() => {
  clearCustomerToken();
  getMe.mockReset();
});

describe('sign-in shared between tabs', () => {
  it('signs this tab out when another tab signs out', async () => {
    setCustomerToken('token-a');
    getMe.mockResolvedValue({ _id: 'a', name: 'Mehak', email: 'a@test.com' });
    const { result } = renderHook(() => useCustomer(), { wrapper });
    await waitFor(() => expect(result.current.isSignedIn).toBe(true));

    act(() => otherTab(null));
    await waitFor(() => expect(result.current.isSignedIn).toBe(false));
    // Nothing left that would still send the old sign-in.
    expect(getCustomerToken()).toBeNull();
  });

  it('follows another tab signing in as someone else', async () => {
    setCustomerToken('token-a');
    getMe.mockResolvedValue({ _id: 'a', name: 'Mehak', email: 'a@test.com' });
    const { result } = renderHook(() => useCustomer(), { wrapper });
    await waitFor(() => expect(result.current.customer?._id).toBe('a'));

    getMe.mockResolvedValue({ _id: 'b', name: 'Zoya', email: 'b@test.com' });
    act(() => otherTab('token-b'));
    await waitFor(() => expect(result.current.customer?._id).toBe('b'));
    expect(getCustomerToken()).toBe('token-b');
  });
});
