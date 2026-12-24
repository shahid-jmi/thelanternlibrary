import type { TFunction } from 'i18next';
import { toast } from '@/app/lib/toast';
import { cartLineKey, type CartLine } from '@/app/cart/CartContext';

interface CartActions {
  add: (line: Omit<CartLine, 'quantity'>, quantity?: number) => void;
  remove: (key: string) => void;
  canAdd: (line: Omit<CartLine, 'quantity'>) => boolean;
}

/**
 * Remove a line from the cart and offer to put it back. The line goes back
 * with the same quantity (at the end of the list) — unless the cart filled up
 * in the meantime, which Undo then says instead of doing nothing.
 */
export function removeWithUndo(cart: CartActions, line: CartLine, title: string, t: TFunction) {
  cart.remove(cartLineKey(line));
  toast(t('toast.removedFromCart'), {
    description: title,
    action: {
      label: t('toast.undo'),
      onClick: () => {
        if (!cart.canAdd(line)) {
          toast.error(t('cart.undoCartFull'), { description: title });
          return;
        }
        cart.add(line, line.quantity);
      },
    },
  });
}
