import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Check, PenLine, ShoppingBag } from 'lucide-react';
import type { ItemType, StockStatus } from '@/app/api/types';
import { cn } from '@/app/lib/cn';
import { useCart, useCartDrawer, type CartLine } from '@/app/cart/CartContext';
import { firstTimeThisSession, toast } from '@/app/lib/toast';

export interface CartableItem extends Omit<CartLine, 'quantity'> {
  isAvailable: boolean;
  stockStatus: StockStatus;
  /** The customer writes a message for it on the product page before buying. */
  needsPersonalization?: boolean;
}

export const canBuy = (item: { isAvailable: boolean; stockStatus: StockStatus }) =>
  item.isAvailable && item.stockStatus !== 'out_of_stock';

/** "Only 2 left" / "Out of stock" — nothing for well-stocked or untracked items. */
export function StockLabel({
  stockStatus,
  stockRemaining,
  className,
}: {
  stockStatus: StockStatus;
  stockRemaining: number | null;
  className?: string;
}) {
  const { t } = useTranslation();
  if (stockStatus === 'low_stock' && stockRemaining !== null) {
    return (
      <span className={cn('text-ember', className)}>
        {t('cart.onlyLeft', { count: stockRemaining })}
      </span>
    );
  }
  if (stockStatus === 'out_of_stock') {
    return <span className={cn('text-destructive', className)}>{t('cart.outOfStock')}</span>;
  }
  return null;
}

export default function AddToCartButton({
  item,
  size = 'lg',
  quiet = false,
  plain = false,
  className,
}: {
  item: CartableItem;
  size?: 'sm' | 'lg';
  /** Outlined until hovered: for cards in a grid, so ember stays the page's one strong action. */
  quiet?: boolean;
  /** No box at all: an icon and words that turn ember on hover, for cards
      where the photo is the frame (the keepsake grids). */
  plain?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const cart = useCart();
  const { openDrawer } = useCartDrawer();
  const inCart = cart.has(item.itemType as ItemType, item.itemId);
  // The small size is a thumb-friendly 40px on phones, 36px from sm up.
  const sizing = plain
    ? 'h-10 text-sm sm:h-9'
    : size === 'lg'
      ? 'h-12 px-7 text-base'
      : 'h-10 px-3 text-xs sm:h-9';
  const tone = plain
    ? 'press transition hover:text-ember'
    : quiet
      ? 'press rounded-sm border border-[var(--button-border)] transition hover:border-ember hover:bg-ember hover:text-ember-foreground'
      : // The same filled button as the rest of the site (ui/Button's ember).
        'press rounded-sm bg-ember text-ember-foreground shadow-[0_8px_18px_-10px_var(--ember)] transition hover:brightness-110';

  if (!canBuy(item)) {
    return (
      <button
        type="button"
        disabled
        className={cn(
          'inline-flex items-center opacity-55',
          !plain && 'rounded-sm border border-border',
          sizing,
          className
        )}
      >
        {item.isAvailable ? t('cart.outOfStock') : t('book.unavailable')}
      </button>
    );
  }

  // The message is written on the product page, so cards send the customer there.
  if (item.needsPersonalization) {
    return (
      <Link
        to={`/${item.itemType}/${item.itemId}#personalize`}
        className={cn('inline-flex items-center justify-center gap-2', tone, sizing, className)}
      >
        <PenLine className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} />
        {t('personalization.personalize')}
      </Link>
    );
  }

  if (inCart) {
    return (
      <button
        type="button"
        onClick={() => openDrawer()}
        className={cn(
          'press inline-flex items-center justify-center gap-2 text-ember transition',
          plain
            ? 'hover:underline hover:underline-offset-4'
            : 'rounded-sm border border-ember hover:bg-ember/10',
          sizing,
          className
        )}
      >
        <Check className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} />
        {t('cart.inCart')}
      </button>
    );
  }

  const {
    isAvailable: _isAvailable,
    stockStatus: _stockStatus,
    needsPersonalization: _needs,
    ...line
  } = item;
  return (
    <button
      type="button"
      onClick={() => {
        // A full cart takes nothing more: say so, rather than a toast for an
        // item that never went in.
        if (!cart.hasRoom) {
          toast.error(t('personalization.errorCartFull'), {
            action: { label: t('cart.viewCart'), onClick: () => openDrawer() },
          });
          return;
        }
        cart.add(line);
        // A toast instead of sliding the drawer open, so shoppers can keep
        // browsing; "View cart" opens it when they want it. Only the first
        // add of the session: after that the button turning "In cart" and
        // the header bag's hop say it.
        if (!firstTimeThisSession('added-to-cart')) return;
        toast.success(t('toast.addedToCart'), {
          description: line.title,
          action: { label: t('cart.viewCart'), onClick: () => openDrawer() },
        });
      }}
      className={cn('inline-flex items-center justify-center gap-2', tone, sizing, className)}
    >
      <ShoppingBag className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} />
      {t('cart.add')}
    </button>
  );
}
