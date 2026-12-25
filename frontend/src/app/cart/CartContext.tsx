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
import type { ItemType, OrderLineInput, SavedCartItem } from '@/app/api/types';
import { getSavedCart, saveCart } from '@/app/api/customer';
import { useOptionalCustomer } from '@/app/auth/CustomerContext';
import { getCustomerToken } from '@/app/auth/customerStorage';

export const MAX_LINE_QUANTITY = 20;
export const MAX_CART_LINES = 20;

/**
 * What the cart remembers about each item. Title/price are only a display
 * snapshot for while the server quote loads — the server re-prices every
 * line, so a stale snapshot can never change what the customer is charged.
 */
export interface CartLine {
  itemType: ItemType;
  itemId: string;
  quantity: number;
  title: string;
  subtitle: string;
  price: number;
  coverImageUrl: string | null;
  /**
   * Personalized lines carry the customer's message and their own id: every
   * message is a separate line, always one copy, even for the same product.
   */
  lineId?: string;
  personalization?: string;
}

/** What identifies a line: its own id when personalized, else the item. */
export const cartLineKey = (
  line: Pick<CartLine, 'itemType' | 'itemId' | 'lineId' | 'personalization'>
) =>
  line.personalization && line.lineId
    ? `personalized:${line.lineId}`
    : `${line.itemType}:${line.itemId}`;

interface CartContextValue {
  lines: CartLine[];
  itemCount: number;
  /** Adds the item, or more of it. A personalized line is always added as a new line. */
  add: (line: Omit<CartLine, 'quantity'>, quantity?: number) => void;
  /** Lines are addressed by cartLineKey(). Personalized lines stay at one copy. */
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  /** Replaces a personalized line's message, keeping its place in the cart. */
  setPersonalization: (key: string, personalization: string) => void;
  clear: () => void;
  has: (itemType: ItemType, itemId: string) => boolean;
  /** Whether there is room for another line. */
  hasRoom: boolean;
  /**
   * Whether add(line) would put it in the cart right now (the cart as it is
   * at call time, not at the last render) — for an Undo pressed long after
   * the item was taken out.
   */
  canAdd: (line: Omit<CartLine, 'quantity'>) => boolean;
  /** The lines as the server wants them; stable between unrelated renders. */
  orderLines: OrderLineInput[];
}

/**
 * The slide-out cart drawer. Kept in its own context so opening/closing it
 * doesn't re-render every product card that reads the cart.
 */
interface CartDrawerContextValue {
  open: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
}

const STORAGE_KEY = 'lantern-cart';
// Which account (if any) this browser's cart belongs to, and whether it has
// changes the server hasn't confirmed yet. No owner means a guest cart.
const OWNER_KEY = 'lantern-cart-owner';
const SAVE_DELAY_MS = 400;

const CartContext = createContext<CartContextValue | null>(null);
const CartDrawerContext = createContext<CartDrawerContextValue | null>(null);

const isCartLine = (value: unknown): value is CartLine => {
  if (!value || typeof value !== 'object') return false;
  const line = value as Record<string, unknown>;
  return (
    (line.itemType === 'book' || line.itemType === 'product') &&
    typeof line.itemId === 'string' &&
    typeof line.quantity === 'number' &&
    typeof line.title === 'string' &&
    typeof line.price === 'number' &&
    // A personalized line needs both its id and its message.
    (line.personalization === undefined ||
      (typeof line.personalization === 'string' && typeof line.lineId === 'string'))
  );
};

// Browser storage can be unavailable (private mode, blocked site data), so
// every read/write is guarded and the cart still works in memory.
function loadLines(): CartLine[] {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown;
    return Array.isArray(stored) ? stored.filter(isCartLine).slice(0, MAX_CART_LINES) : [];
  } catch {
    return [];
  }
}

function saveLines(lines: CartLine[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Ignore — the cart just won't survive a reload.
  }
}

interface CartOwner {
  customerId: string;
  pending: boolean;
}

function loadOwner(): CartOwner | null {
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

function saveOwner(owner: CartOwner | null): void {
  try {
    if (owner) localStorage.setItem(OWNER_KEY, JSON.stringify(owner));
    else localStorage.removeItem(OWNER_KEY);
  } catch {
    // Ignore — worst case the next sign-in merges instead of replacing.
  }
}

const toRefs = (lines: CartLine[]): OrderLineInput[] =>
  lines.map(({ itemType, itemId, quantity, lineId, personalization }) =>
    personalization && lineId
      ? { itemType, itemId, quantity: 1, lineId, personalization }
      : { itemType, itemId, quantity }
  );

const fromSaved = (item: SavedCartItem): CartLine => ({ ...item });

/**
 * Signing in with a guest cart: keep everything from both. An item in both
 * keeps the larger quantity, so nothing is accidentally doubled.
 */
export function mergeCarts(saved: CartLine[], local: CartLine[]): CartLine[] {
  const merged = saved.map((line) => {
    const mine = local.find((item) => cartLineKey(item) === cartLineKey(line));
    return mine ? { ...line, quantity: Math.max(line.quantity, mine.quantity) } : line;
  });
  for (const line of local) {
    if (merged.length >= MAX_CART_LINES) break;
    if (!merged.some((item) => cartLineKey(item) === cartLineKey(line))) merged.push(line);
  }
  return merged;
}

const clampQuantity = (quantity: number) =>
  Math.max(1, Math.min(MAX_LINE_QUANTITY, Math.floor(quantity)));

const sameItem = (line: CartLine, itemType: ItemType, itemId: string) =>
  line.itemType === itemType && line.itemId === itemId;

// Lines without a message: the one ordinary line for an item.
const samePlainItem = (line: CartLine, itemType: ItemType, itemId: string) =>
  !line.personalization && sameItem(line, itemType, itemId);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(loadLines);
  const linesRef = useRef(lines);
  linesRef.current = lines;

  useEffect(() => saveLines(lines), [lines]);

  // ── Server copy for signed-in customers ──
  // Guests keep a browser-only cart. Once signed in, the cart is loaded from
  // (or merged into) the account and every change is saved back, so it
  // follows the customer to other browsers.
  const customerContext = useOptionalCustomer();
  const customerId = customerContext?.customer?._id ?? null;
  const sessionLoading = customerContext?.isLoading ?? false;
  const hasCustomerContext = customerContext !== null;
  // The account whose saved cart this browser is now mirroring.
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  // What the server last confirmed, to skip saves that change nothing.
  const lastSaved = useRef('');

  useEffect(() => {
    if (!hasCustomerContext || sessionLoading) return;

    if (!customerId) {
      setSyncedFor(null);
      // Signed out (or the session expired): the items are safe on the
      // account, so empty this browser's cart for whoever uses it next. A
      // token still present means the account just failed to load — keep it.
      if (loadOwner() && !getCustomerToken()) {
        saveOwner(null);
        setLines([]);
      }
      return;
    }

    let cancelled = false;
    getSavedCart()
      .then((saved) => {
        if (cancelled) return;
        const savedLines = saved.items.map(fromSaved);
        const owner = loadOwner();
        let next: CartLine[];
        if (!owner) next = mergeCarts(savedLines, linesRef.current);
        else if (owner.customerId === customerId && owner.pending) next = linesRef.current;
        else next = savedLines;

        lastSaved.current = JSON.stringify(toRefs(savedLines));
        saveOwner({ customerId, pending: owner?.customerId === customerId && owner.pending });
        setLines(next);
        setSyncedFor(customerId);
      })
      .catch(() => {
        // Offline or server trouble: keep the browser cart and try again on
        // the next sign-in or page load.
      });
    return () => {
      cancelled = true;
    };
  }, [hasCustomerContext, customerId, sessionLoading]);

  useEffect(() => {
    if (!customerId || syncedFor !== customerId) return;
    // Signed out meanwhile (in another tab, say): this is a guest's cart now,
    // not the account's, so neither save it nor mark it as the account's.
    if (!getCustomerToken()) return;
    const refs = toRefs(lines);
    const key = JSON.stringify(refs);
    if (key === lastSaved.current) return;

    // Remember there is an unsaved change, so a reload before the save lands
    // keeps this browser's version instead of the older server one.
    saveOwner({ customerId, pending: true });
    const timer = window.setTimeout(() => {
      saveCart(refs)
        .then(() => {
          lastSaved.current = key;
          if (JSON.stringify(toRefs(linesRef.current)) === key) {
            saveOwner({ customerId, pending: false });
          }
        })
        .catch(() => {
          // Stays pending; the next change or page load retries.
        });
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [lines, customerId, syncedFor]);

  // Keep several open tabs in sync.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setLines(loadLines());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback((line: Omit<CartLine, 'quantity'>, quantity = 1) => {
    setLines((current) => {
      if (line.personalization && line.lineId) {
        // Putting back the same line (undo) must not duplicate it.
        if (current.some((item) => cartLineKey(item) === cartLineKey(line))) return current;
        if (current.length >= MAX_CART_LINES) return current;
        return [...current, { ...line, quantity: 1 }];
      }
      const existing = current.find((item) => samePlainItem(item, line.itemType, line.itemId));
      if (existing) {
        return current.map((item) =>
          item === existing
            ? { ...item, ...line, quantity: clampQuantity(item.quantity + quantity) }
            : item
        );
      }
      if (current.length >= MAX_CART_LINES) return current;
      return [...current, { ...line, quantity: clampQuantity(quantity) }];
    });
  }, []);

  const setQuantity = useCallback((key: string, quantity: number) => {
    setLines((current) =>
      current.map((item) =>
        cartLineKey(item) === key && !item.personalization
          ? { ...item, quantity: clampQuantity(quantity) }
          : item
      )
    );
  }, []);

  const remove = useCallback((key: string) => {
    setLines((current) => current.filter((item) => cartLineKey(item) !== key));
  }, []);

  const setPersonalization = useCallback((key: string, personalization: string) => {
    setLines((current) =>
      current.map((item) =>
        cartLineKey(item) === key && item.personalization ? { ...item, personalization } : item
      )
    );
  }, []);

  const clear = useCallback(() => setLines([]), []);

  // Mirrors add(): more of a plain item already in the cart, or a line put
  // back that is already there, needs no new room.
  const canAdd = useCallback((line: Omit<CartLine, 'quantity'>) => {
    const current = linesRef.current;
    if (line.personalization && line.lineId) {
      if (current.some((item) => cartLineKey(item) === cartLineKey(line))) return true;
    } else if (current.some((item) => samePlainItem(item, line.itemType, line.itemId))) {
      return true;
    }
    return current.length < MAX_CART_LINES;
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      add,
      setQuantity,
      remove,
      setPersonalization,
      clear,
      has: (itemType, itemId) => lines.some((line) => sameItem(line, itemType, itemId)),
      hasRoom: lines.length < MAX_CART_LINES,
      canAdd,
      orderLines: toRefs(lines),
    }),
    [lines, add, setQuantity, remove, setPersonalization, clear, canAdd]
  );

  // Stable callbacks: the drawer closes itself in an effect keyed on them.
  const [drawerOpen, setDrawerOpen] = useState(false);
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const drawer = useMemo<CartDrawerContextValue>(
    () => ({ open: drawerOpen, openDrawer, closeDrawer }),
    [drawerOpen, openDrawer, closeDrawer]
  );

  return (
    <CartContext.Provider value={value}>
      <CartDrawerContext.Provider value={drawer}>{children}</CartDrawerContext.Provider>
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside <CartProvider>');
  return context;
}

export function useCartDrawer(): CartDrawerContextValue {
  const context = useContext(CartDrawerContext);
  if (!context) throw new Error('useCartDrawer must be used inside <CartProvider>');
  return context;
}
