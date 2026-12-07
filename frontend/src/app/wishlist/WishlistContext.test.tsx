import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { SavedWishlistItem } from '@/app/api/types';

const session = vi.hoisted(() => ({
  customer: null as { _id: string } | null,
  isLoading: false,
  token: null as string | null,
}));
const api = vi.hoisted(() => ({
  getSavedWishlist: vi.fn(),
  saveWishlist: vi.fn(),
}));

vi.mock('@/app/auth/CustomerContext', () => ({
  useOptionalCustomer: () => ({ customer: session.customer, isLoading: session.isLoading }),
}));
vi.mock('@/app/auth/customerStorage', () => ({ getCustomerToken: () => session.token }));
vi.mock('@/app/api/customer', () => api);

const { WishlistProvider, mergeWishlists, useWishlist } =
  await import('@/app/wishlist/WishlistContext');

const wrapper = ({ children }: { children: ReactNode }) => (
  <WishlistProvider>{children}</WishlistProvider>
);

const saved = (itemId: string, addedAt: string): SavedWishlistItem => ({
  itemType: 'book',
  itemId,
  title: `Book ${itemId}`,
  subtitle: 'An Author',
  price: 100,
  coverImageUrl: null,
  isAvailable: true,
  stockStatus: 'in_stock',
  addedAt,
});
const { addedAt: _a, ...bookA } = saved('a', '');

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
  api.getSavedWishlist.mockReset();
  api.saveWishlist.mockReset().mockImplementation(async (items) => ({ items }));
});

describe('mergeWishlists', () => {
  it('keeps items from both, newest first, without duplicates', () => {
    const merged = mergeWishlists(
      [saved('a', '2026-01-01T00:00:00Z'), saved('b', '2026-03-01T00:00:00Z')],
      [saved('a', '2026-05-01T00:00:00Z'), saved('c', '2026-02-01T00:00:00Z')]
    );
    expect(merged.map((item) => item.itemId)).toEqual(['b', 'c', 'a']);
  });
});

describe('wishlist', () => {
  it('adds, ignores a second add, removes and restores', () => {
    const { result } = renderHook(() => useWishlist(), { wrapper });
    act(() => result.current.add(bookA));
    act(() => result.current.add(bookA));
    expect(result.current.count).toBe(1);
    expect(result.current.has('book', 'a')).toBe(true);

    const item = result.current.items[0]!;
    act(() => result.current.remove('book', 'a'));
    expect(result.current.count).toBe(0);
    act(() => result.current.restore(item));
    expect(result.current.items).toEqual([item]);
  });

  it('keeps a guest wishlist in the browser only', () => {
    const { result } = renderHook(() => useWishlist(), { wrapper });
    act(() => result.current.add(bookA));
    expect(JSON.parse(localStorage.getItem('lantern-wishlist') ?? '[]')).toHaveLength(1);
    expect(api.getSavedWishlist).not.toHaveBeenCalled();
    expect(api.saveWishlist).not.toHaveBeenCalled();
  });

  it('merges the guest wishlist into the account on sign-in and saves it', async () => {
    api.getSavedWishlist.mockResolvedValue({ items: [saved('b', '2020-01-01T00:00:00Z')] });
    const { result, rerender } = renderHook(() => useWishlist(), { wrapper });
    act(() => result.current.add(bookA));

    signIn();
    rerender();

    await waitFor(() => expect(result.current.count).toBe(2));
    await waitFor(() =>
      expect(api.saveWishlist).toHaveBeenCalledWith([
        { itemType: 'book', itemId: 'a' },
        { itemType: 'book', itemId: 'b' },
      ])
    );
  });

  it('empties the browser wishlist on sign-out', async () => {
    api.getSavedWishlist.mockResolvedValue({ items: [saved('a', '2026-01-01T00:00:00Z')] });
    signIn();
    const { result, rerender } = renderHook(() => useWishlist(), { wrapper });
    await waitFor(() => expect(result.current.count).toBe(1));

    signOut();
    rerender();
    await waitFor(() => expect(result.current.count).toBe(0));
    expect(localStorage.getItem('lantern-wishlist-owner')).toBeNull();
  });
});
