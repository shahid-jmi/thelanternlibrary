import { useSearchParams } from 'react-router';
import { cartLineKey, useCart, type CartLine } from '@/app/cart/CartContext';

/** The in-page anchor of a product's message box ("Personalize", "Edit"). */
export const PERSONALIZE_ANCHOR = 'personalize';

/**
 * ?edit=<lineId> on a product page: the cart's Edit link, to change the
 * message of a line already in the cart instead of adding a new one.
 */
export const EDIT_PARAM = 'edit';

/**
 * The cart line being edited on this product page, if the address names one
 * that is still in the cart, with a way to stop editing.
 */
export function usePersonalizationEdit(itemId: string): {
  line: (CartLine & { key: string }) | null;
  stopEditing: () => void;
} {
  const [params, setParams] = useSearchParams();
  const cart = useCart();
  const lineId = params.get(EDIT_PARAM);
  const found = lineId
    ? cart.lines.find(
        (item) => item.lineId === lineId && item.itemId === itemId && item.personalization
      )
    : undefined;

  const stopEditing = () =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete(EDIT_PARAM);
        return next;
      },
      { replace: true, preventScrollReset: true }
    );

  return { line: found ? { ...found, key: cartLineKey(found) } : null, stopEditing };
}
