import type { PublicOrder } from '@/app/api/types';

// The order just placed at checkout, kept for this tab only. The cart is
// emptied when an order is placed, so without this a refresh (or Back and
// Forward) on the confirmation would leave a guest with no way back to the
// order, or to the "Pay now" button of one still waiting for payment.

const STORAGE_KEY = 'lantern.placedOrder';

export interface StoredPlacedOrder {
  order: PublicOrder;
  paidOnline: boolean;
}

export function readPlacedOrder(): StoredPlacedOrder | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPlacedOrder;
    return parsed?.order?._id ? parsed : null;
  } catch {
    return null;
  }
}

export function savePlacedOrder(value: StoredPlacedOrder) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the confirmation still shows, it just won't
    // survive a refresh.
  }
}

export function clearPlacedOrder() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

/** The private address of a guest's order, as a full link to keep or share. */
export function guestOrderUrl(order: Pick<PublicOrder, '_id' | 'accessToken'>): string | null {
  if (!order.accessToken) return null;
  return `${window.location.origin}/order/${order._id}?token=${encodeURIComponent(order.accessToken)}`;
}
