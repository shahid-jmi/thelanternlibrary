import { useCallback } from 'react';
import type { ItemType, OrderLineInput } from '@/app/api/types';
import { useCart } from '@/app/cart/CartContext';
import { useOrderQuote } from '@/app/queries/orders';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';

// Quantity taps come in bursts (+ + + +); price the cart once they settle
// rather than sending one quote request per tap.
const QUOTE_DELAY_MS = 300;
const NO_LINES: OrderLineInput[] = [];

/**
 * The server's price for the current cart, shared by the drawer, the cart
 * page and checkout (one cache entry, so moving between them doesn't refetch).
 * Pass `enabled: false` to skip pricing, e.g. while the drawer is closed.
 */
export function useCartQuote({
  enabled = true,
  state,
  couponCode,
}: { enabled?: boolean; state?: string; couponCode?: string } = {}) {
  const { lines, orderLines } = useCart();
  const settledLines = useDebouncedValue(orderLines, QUOTE_DELAY_MS);
  const quoteQuery = useOrderQuote(enabled ? settledLines : NO_LINES, state, couponCode);
  const quote = enabled && lines.length > 0 ? quoteQuery.data : undefined;

  const quoteLine = useCallback(
    (itemType: ItemType, itemId: string) =>
      quote?.lines.find((line) => line.itemType === itemType && line.itemId === itemId),
    [quote]
  );

  return { quoteQuery, quote, quoteLine };
}
