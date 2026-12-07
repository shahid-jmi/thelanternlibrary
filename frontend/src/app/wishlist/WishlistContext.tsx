import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { ItemType, SavedWishlistItem, StockStatus, WishlistItemRef } from '@/app/api/types';
import { getSavedWishlist, saveWishlist } from '@/app/api/customer';
import { useOptionalCustomer } from '@/app/auth/CustomerContext';
import { getCustomerToken } from '@/app/auth/customerStorage';

export const MAX_WISHLIST_ITEMS = 100;

/**
 * A saved-for-later item. Like the cart, title/price/stock are a display
 * snapshot: for signed-in customers the server refreshes them on every page
 * load, and the cart re-prices everything at checkout anyway.
 */
export interface WishlistItem {
  itemType: ItemType;
  itemId: string;
  title: string;
  subtitle: string;
  price: number;
  coverImageUrl: string | null;
  isAvailable: boolean;
  stockStatus: StockStatus;
  /** Personalized: bought from its page, after writing the message. */
  needsPersonalization?: boolean;
  /** ISO date; the list is kept newest first. */
  addedAt: string;
}

export type WishlistableItem = Omit<WishlistItem, 'addedAt'>;

interface WishlistContextValue {
  items: WishlistItem[];
  count: number;
  has: (itemType: ItemType, itemId: string) => boolean;
  add: (item: WishlistableItem) => void;
  /** Puts back an item exactly as it was (same position by date). */
  restore: (item: WishlistItem) => void;
  remove: (itemType: ItemType, itemId: string) => void;
}

const STORAGE_KEY = 'lantern-wishlist';
// Same idea as the cart's owner key: which account this browser's list
// mirrors, and whether it has changes the server hasn't confirmed yet.
const OWNER_KEY = 'lantern-wishlist-owner';
const SAVE_DELAY_MS = 400;

const WishlistContext = createContext<WishlistContextValue | null>(null);

const STOCK_STATUSES: StockStatus[] = ['in_stock', 'low_stock', 'out_of_stock', 'untracked'];

const isWishlistItem = (value: unknown): value is WishlistItem => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    (item.itemType === 'book' || item.itemType === 'product') &&
    typeof item.itemId === 'string' &&
    typeof item.title === 'string' &&
    typeof item.price === 'number' &&
    typeof item.isAvailable === 'boolean' &&
    STOCK_STATUSES.includes(item.stockStatus as StockStatus) &&
    typeof item.addedAt === 'string'
  );
};

// Storage can be unavailable (private mode, blocked site data); the list then
// just lives in memory.
function loadItems(): WishlistItem[] {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown;
    return Array.isArray(stored) ? stored.filter(isWishlistItem).slice(0, MAX_WISHLIST_ITEMS) : [];
  } catch {
    return [];
  }
}

function saveItems(items: WishlistItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore — the list just won't survive a reload.
  }
}

interface WishlistOwner {
  customerId: string;
  pending: boolean;
}

function loadOwner(): WishlistOwner | null {
  try {
    const stored = JSON.parse(localStorage.getItem(OWNER_KEY) ?? 'null') as unknown;
    if (stored && typeof stored === 'object' && 'customerId' in stored) {
      const owner = stored as Record<string, unknown>;
      if (typeof owner.customerId === 'string') {
        return { customerId: owner.customerId, pending: owner.pending === true };
      }
    }
  } catch {
    // Fall through.
  }
  return null;
}

function saveOwner(owner: WishlistOwner | null): void {
  try {
    if (owner) localStorage.setItem(OWNER_KEY, JSON.stringify(owner));
    else localStorage.removeItem(OWNER_KEY);
  } catch {
    // Ignore — worst case the next sign-in merges instead of replacing.
  }
}

const sameItem = (item: WishlistItemRef, itemType: ItemType, itemId: string) =>
  item.itemType === itemType && item.itemId === itemId;

const toRefs = (items: WishlistItem[]): WishlistItemRef[] =>
  items.map(({ itemType, itemId }) => ({ itemType, itemId }));

const fromSaved = (item: SavedWishlistItem): WishlistItem => ({ ...item });

const newestFirst = (a: WishlistItem, b: WishlistItem) => b.addedAt.localeCompare(a.addedAt);

/**
 * Signing in with a guest wishlist: keep everything from both, newest first.
 * The account's copy wins for an item in both (its details are fresher).
 */
export function mergeWishlists(saved: WishlistItem[], local: WishlistItem[]): WishlistItem[] {
  const merged = [...saved];
  for (const item of local) {
    if (!merged.some((other) => sameItem(other, item.itemType, item.itemId))) merged.push(item);
  }
  return merged.sort(newestFirst).slice(0, MAX_WISHLIST_ITEMS);
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<WishlistItem[]>(loadItems);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => saveItems(items), [items]);

  // ── Server copy for signed-in customers (mirrors CartProvider) ──
  const customerContext = useOptionalCustomer();
  const customerId = customerContext?.customer?._id ?? null;
  const sessionLoading = customerContext?.isLoading ?? false;
  const hasCustomerContext = customerContext !== null;
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  const lastSaved = useRef('');

  useEffect(() => {
    if (!hasCustomerContext || sessionLoading) return;

    if (!customerId) {
      setSyncedFor(null);
      // Signed out: the list is safe on the account, so clear this browser's
      // copy. A token still present means the account just failed to load.
      if (loadOwner() && !getCustomerToken()) {
        saveOwner(null);
        setItems([]);
      }
      return;
    }

    let cancelled = false;
    getSavedWishlist()
      .then((saved) => {
        if (cancelled) return;
        const savedItems = saved.items.map(fromSaved);
        const owner = loadOwner();
        let next: WishlistItem[];
        if (!owner) next = mergeWishlists(savedItems, itemsRef.current);
        else if (owner.customerId === customerId && owner.pending) next = itemsRef.current;
        else next = savedItems;

        lastSaved.current = JSON.stringify(toRefs(savedItems));
        saveOwner({ customerId, pending: owner?.customerId === customerId && owner.pending });
        setItems(next);
        setSyncedFor(customerId);
      })
      .catch(() => {
        // Offline or server trouble: keep the browser copy, retry next load.
      });
    return () => {
      cancelled = true;
    };
  }, [hasCustomerContext, customerId, sessionLoading]);

  useEffect(() => {
    if (!customerId || syncedFor !== customerId) return;
    const refs = toRefs(items);
    const key = JSON.stringify(refs);
    if (key === lastSaved.current) return;

    saveOwner({ customerId, pending: true });
    const timer = window.setTimeout(() => {
      saveWishlist(refs)
        .then(() => {
          lastSaved.current = key;
          if (JSON.stringify(toRefs(itemsRef.current)) === key) {
            saveOwner({ customerId, pending: false });
          }
        })
        .catch(() => {
          // Stays pending; the next change or page load retries.
        });
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [items, customerId, syncedFor]);

  // Keep several open tabs in sync.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setItems(loadItems());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback((item: WishlistableItem) => {
    setItems((current) => {
      if (current.some((other) => sameItem(other, item.itemType, item.itemId))) return current;
      // Newest first; at the limit the oldest item makes room.
      return [{ ...item, addedAt: new Date().toISOString() }, ...current].slice(
        0,
        MAX_WISHLIST_ITEMS
      );
    });
  }, []);

  const restore = useCallback((item: WishlistItem) => {
    setItems((current) => {
      if (current.some((other) => sameItem(other, item.itemType, item.itemId))) return current;
      return [...current, item].sort(newestFirst).slice(0, MAX_WISHLIST_ITEMS);
    });
  }, []);

  const remove = useCallback((itemType: ItemType, itemId: string) => {
    setItems((current) => current.filter((item) => !sameItem(item, itemType, itemId)));
  }, []);

  const value = useMemo<WishlistContextValue>(
    () => ({
      items,
      count: items.length,
      has: (itemType, itemId) => items.some((item) => sameItem(item, itemType, itemId)),
      add,
      restore,
      remove,
    }),
    [items, add, restore, remove]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const context = useContext(WishlistContext);
  if (!context) throw new Error('useWishlist must be used inside <WishlistProvider>');
  return context;
}
