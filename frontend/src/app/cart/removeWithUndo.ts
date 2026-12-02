import type { TFunction } from 'i18next';
import { toast } from '@/app/lib/toast';
import type { CartLine } from '@/app/cart/CartContext';

interface CartActions {
  add: (line: Omit<CartLine, 'quantity'>, quantity?: number) => void;
  remove: (itemType: CartLine['itemType'], itemId: string) => void;
}

/**
 * Remove a line from the cart and offer to put it back. The line goes back
 * with the same quantity (at the end of the list).
 */
export function removeWithUndo(cart: CartActions, line: CartLine, title: string, t: TFunction) {
  cart.remove(line.itemType, line.itemId);
  toast(t('toast.removedFromCart'), {
    description: title,
    action: {
      label: t('toast.undo'),
      onClick: () => cart.add(line, line.quantity),
    },
  });
}
