import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { SavedCartItem } from '@/app/api/types';

// A stand-in for the signed-in state and the cart API, so these tests can
// sign in and out without a server.
const session = vi.hoisted(() => ({
  customer: null as { _id: string } | null,
  isLoading: false,
  token: null as string | null,
}));
const api = vi.hoisted(() => ({
  getSavedCart: vi.fn(),
  saveCart: vi.fn(),
}));

vi.mock('@/app/auth/CustomerContext', () => ({
  useOptionalCustomer: () => ({ customer: session.customer, isLoading: session.isLoading }),
}));
vi.mock('@/app/auth/customerStorage', () => ({ getCustomerToken: () => session.token }));
vi.mock('@/app/api/customer', () => api);

const { CartProvider, mergeCarts, useCart } = await import('@/app/cart/CartContext');

const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;

const line = (itemId: string, quantity: number): SavedCartItem => ({
  itemType: 'book',
  itemId,
  quantity,
  title: `Book ${itemId}`,
  subtitle: 'An Author',
  price: 100,
  coverImageUrl: null,
});
const { quantity: _q, ...bookA } = line('a', 1);

const signIn = (id = 'c1') => {
  session.customer = { _id: id };
  session.token = 'token';
};
const signOut = () => {
  session.customer = null;
  session.token = null;
};

beforeEach(() => {
  localStorage.clear();
  signOut();
  api.getSavedCart.mockReset();
  api.saveCart.mockReset().mockImplementation(async (items) => ({ items }));
});

describe('mergeCarts', () => {
  it('keeps both carts and the larger quantity for a shared item', () => {
    const merged = mergeCarts([line('a', 2), line('b', 1)], [line('a', 5), line('c', 3)]);
    expect(merged.map(({ itemId, quantity }) => [itemId, quantity])).toEqual([
      ['a', 5],
      ['b', 1],
      ['c', 3],
    ]);
  });
});

describe('signed-in cart', () => {
  it('leaves a guest cart in the browser only', () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.add(bookA));
    expect(result.current.lines).toHaveLength(1);
    expect(api.getSavedCart).not.toHaveBeenCalled();
    expect(api.saveCart).not.toHaveBeenCalled();
  });

  it('merges the guest cart into the account on sign-in and saves the result', async () => {
    api.getSavedCart.mockResolvedValue({ items: [line('b', 1)] });
    const { result, rerender } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.add(bookA, 2));

    signIn();
    rerender();

    await waitFor(() => expect(result.current.lines).toHaveLength(2));
    await waitFor(() =>
      expect(api.saveCart).toHaveBeenCalledWith([
        { itemType: 'book', itemId: 'b', quantity: 1 },
        { itemType: 'book', itemId: 'a', quantity: 2 },
      ])
    );
  });

  it('shows the saved cart, not a stale browser copy, on a reload', async () => {
    localStorage.setItem('lantern-cart', JSON.stringify([line('old', 1)]));
    localStorage.setItem(
      'lantern-cart-owner',
      JSON.stringify({ customerId: 'c1', pending: false })
    );
    api.getSavedCart.mockResolvedValue({ items: [line('a', 3)] });
    signIn();

    const { result } = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(result.current.lines.map((l) => l.itemId)).toEqual(['a']));
    expect(api.saveCart).not.toHaveBeenCalled();
  });

  it('saves changes made while signed in', async () => {
    api.getSavedCart.mockResolvedValue({ items: [] });
    signIn();
    const { result } = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(api.getSavedCart).toHaveBeenCalled());
    await waitFor(() => expect(localStorage.getItem('lantern-cart-owner')).toContain('c1'));

    act(() => result.current.add(bookA));
    await waitFor(() =>
      expect(api.saveCart).toHaveBeenCalledWith([{ itemType: 'book', itemId: 'a', quantity: 1 }])
    );
  });

  it('empties the browser cart on sign-out', async () => {
    api.getSavedCart.mockResolvedValue({ items: [line('a', 1)] });
    signIn();
    const { result, rerender } = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(result.current.lines).toHaveLength(1));

    signOut();
    rerender();
    await waitFor(() => expect(result.current.lines).toHaveLength(0));
    expect(localStorage.getItem('lantern-cart-owner')).toBeNull();
  });

  it('does not claim a guest cart for an account signed out in another tab', async () => {
    api.getSavedCart.mockResolvedValue({ items: [] });
    signIn();
    const { result } = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(localStorage.getItem('lantern-cart-owner')).toContain('c1'));

    // The sign-in is gone from the browser, but this tab hasn't caught up yet.
    session.token = null;
    act(() => result.current.add(bookA));
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(api.saveCart).not.toHaveBeenCalled();
    expect(localStorage.getItem('lantern-cart-owner')).not.toContain('"pending":true');
  });
});
