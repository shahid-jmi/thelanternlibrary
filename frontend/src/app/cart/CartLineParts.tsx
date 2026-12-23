import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, Minus, Package, PenLine, Plus } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import { cartLineKey, useCart, type CartLine } from '@/app/cart/CartContext';
import type { ItemType } from '@/app/api/types';

// Pieces shared by the cart drawer (compact) and the cart page (roomier).

/**
 * A thumbnail's shape, by what it shows: a book's cover is 2:3 and a
 * keepsake's photo 4:5 (as on their cards), so neither is cropped. Give the
 * thumbnail a width; the height follows.
 */
export const thumbAspect = (itemType: ItemType) =>
  itemType === 'book' ? 'aspect-[2/3]' : 'aspect-[4/5]';

export function CartLineThumb({
  line,
  className,
  iconClassName,
}: {
  line: CartLine;
  className: string;
  iconClassName: string;
}) {
  const Icon = line.itemType === 'book' ? BookOpen : Package;
  return (
    <div
      className={cn(
        'shrink-0 overflow-hidden rounded-sm border border-border',
        thumbAspect(line.itemType),
        className
      )}
    >
      {line.coverImageUrl ? (
        <img
          src={line.coverImageUrl}
          alt=""
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full items-center justify-center opacity-50">
          <Icon className={iconClassName} />
        </div>
      )}
    </div>
  );
}

export function QuantityStepper({
  line,
  max,
  compact = false,
}: {
  line: CartLine;
  max: number;
  /** Drawer size: large touch targets on phones, small on desktop. */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const { setQuantity } = useCart();
  const button = cn(
    'flex items-center justify-center transition hover:bg-secondary disabled:opacity-40',
    compact ? 'h-10 w-10 sm:h-7 sm:w-7' : 'h-9 w-9'
  );
  const icon = compact ? 'h-3.5 w-3.5' : 'h-4 w-4';

  // A personalized item is one of a kind: no more copies of it.
  if (line.personalization) {
    return <span className="text-xs italic opacity-65">{t('personalization.oneCopy')}</span>;
  }
  const change = (quantity: number) => setQuantity(cartLineKey(line), quantity);

  return (
    <div
      className="inline-flex items-center rounded-sm border border-border"
      aria-label={t('cart.quantity')}
    >
      <button
        type="button"
        aria-label={t('cart.decrease')}
        disabled={line.quantity <= 1}
        onClick={() => change(line.quantity - 1)}
        className={button}
      >
        <Minus className={icon} />
      </button>
      <span className={cn('w-8 text-center text-sm', compact && 'sm:w-7 sm:text-xs')}>
        {line.quantity}
      </span>
      <button
        type="button"
        aria-label={t('cart.increase')}
        disabled={line.quantity >= max}
        onClick={() => change(line.quantity + 1)}
        className={button}
      >
        <Plus className={icon} />
      </button>
    </div>
  );
}

/** On a personalized line: the start of the customer's message. */
export function PersonalizationSnippet({
  line,
  className,
}: {
  line: CartLine;
  className?: string;
}) {
  if (!line.personalization) return null;
  return (
    <p className={cn('flex items-start gap-1.5 text-xs opacity-75', className)}>
      <PenLine aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0 text-accent" />
      <span className="line-clamp-2 italic" dir="auto">
        “{line.personalization}”
      </span>
    </p>
  );
}

/** "Checkout" — a link once the server says the cart can be ordered. */
export function CheckoutButton({ canOrder, className }: { canOrder: boolean; className: string }) {
  const { t } = useTranslation();
  const base = cn(
    'flex w-full items-center justify-center rounded-sm bg-ember px-6 text-ember-foreground',
    className
  );
  return canOrder ? (
    <Link to="/checkout" className={cn(base, 'transition hover:opacity-90')}>
      {t('cart.checkout')}
    </Link>
  ) : (
    <button type="button" disabled className={cn(base, 'opacity-50')}>
      {t('cart.checkout')}
    </button>
  );
}

/** Where to go from an empty cart: the books, or quietly, the keepsakes. */
export function EmptyCartLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
      <Link
        to="/catalog"
        onClick={onNavigate}
        className="inline-flex h-11 items-center rounded-sm bg-ember px-6 text-ember-foreground transition hover:brightness-110"
      >
        {t('cart.browse')}
      </Link>
      <Link
        to="/keepsakes"
        onClick={onNavigate}
        className="inline-flex h-11 items-center underline decoration-border underline-offset-[6px] opacity-80 transition hover:text-ember hover:decoration-ember hover:opacity-100"
      >
        {t('cart.seeKeepsakes')}
      </Link>
    </div>
  );
}
