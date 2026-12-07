import { useCallback } from 'react';
import type { OrderLineInput, PaymentPlan } from '@/app/api/types';
import { useCart, type CartLine } from '@/app/cart/CartContext';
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
  paymentPlan = 'prepaid',
  giftWrap = false,
  giftCardCode,
}: {
  enabled?: boolean;
  state?: string;
  couponCode?: string;
  paymentPlan?: PaymentPlan;
  giftWrap?: boolean;
  giftCardCode?: string;
} = {}) {
  const { lines, orderLines } = useCart();
  const settledLines = useDebouncedValue(orderLines, QUOTE_DELAY_MS);
  const quoteQuery = useOrderQuote(
    enabled ? settledLines : NO_LINES,
    state,
    couponCode,
    paymentPlan,
    giftWrap,
    giftCardCode
  );
  const quote = enabled && lines.length > 0 ? quoteQuery.data : undefined;

  // Personalized lines are matched by their own id; ordinary lines by the item.
  const quoteLine = useCallback(
    (line: Pick<CartLine, 'itemType' | 'itemId' | 'lineId' | 'personalization'>) =>
      quote?.lines.find((priced) =>
        line.personalization && line.lineId
          ? priced.lineId === line.lineId
          : !priced.lineId && priced.itemType === line.itemType && priced.itemId === line.itemId
      ),
    [quote]
  );

  return { quoteQuery, quote, quoteLine };
}
