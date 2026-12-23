import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, Loader2, Minus, Package, PenLine, Plus } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import { MAX_LINE_QUANTITY, cartLineKey, useCart, type CartLine } from '@/app/cart/CartContext';
import type { ItemType } from '@/app/api/types';
import { EDIT_PARAM, PERSONALIZE_ANCHOR } from '@/app/cart/personalizationEdit';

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
  /** Drawer size: smaller on desktop than the cart page's. Both are 44px+ on phones. */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const { setQuantity } = useCart();
  const button = cn(
    'press flex items-center justify-center transition hover:bg-secondary disabled:opacity-40',
    compact ? 'h-10 w-10 sm:h-7 sm:w-7' : 'size-[44px] sm:size-9'
  );
  const icon = compact ? 'h-3.5 w-3.5' : 'h-4 w-4';

  // A personalized item is one of a kind: no more copies of it. Another one
  // is a new line with its own message, written on the product page.
  if (line.personalization) {
    return (
      <span className="flex flex-col items-start gap-0.5 text-xs">
        <span className="italic opacity-65">{t('personalization.oneCopy')}</span>
        <Link
          to={`/${line.itemType}/${line.itemId}#${PERSONALIZE_ANCHOR}`}
          className="underline decoration-border underline-offset-4 opacity-80 transition hover:text-ember hover:decoration-ember hover:opacity-100"
        >
          {t('personalization.addAnother')}
        </Link>
      </span>
    );
  }
  const change = (quantity: number) => setQuantity(cartLineKey(line), quantity);
  // At the top: say why "+" stopped, rather than leave a grey button.
  const atLimit = line.quantity >= max;
  const limitNote =
    max < MAX_LINE_QUANTITY
      ? t('cart.onlyLeft', { count: max })
      : t('cart.maxPerOrder', { count: MAX_LINE_QUANTITY });

  return (
    <div className="flex flex-col items-start gap-1">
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
          {/* Keyed so the number pops each time it changes. */}
          <span key={line.quantity} className="qty-pop inline-block tabular-nums">
            {line.quantity}
          </span>
        </span>
        <button
          type="button"
          aria-label={t('cart.increase')}
          disabled={atLimit}
          title={atLimit ? limitNote : undefined}
          onClick={() => change(line.quantity + 1)}
          className={button}
        >
          <Plus className={icon} />
        </button>
      </div>
      {atLimit && (
        <span role="status" className="text-xs opacity-70">
          {limitNote}
        </span>
      )}
    </div>
  );
}

/** On a personalized line: the customer's message, to open in full or change. */
export function PersonalizationSnippet({
  line,
  className,
}: {
  line: CartLine;
  className?: string;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  if (!line.personalization) return null;
  // Long or several-line messages are cut short; the shopper can open the
  // whole text to check it before paying, and change it on the product page.
  const long = line.personalization.length > 70 || line.personalization.includes('\n');
  return (
    <div className={cn('text-xs', className)}>
      <p className="flex items-start gap-1.5 opacity-75">
        <PenLine aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0 text-accent" />
        <span
          className={cn('italic', expanded ? 'whitespace-pre-line' : 'line-clamp-2')}
          dir="auto"
        >
          “{line.personalization}”
        </span>
      </p>
      <p className="mt-1 flex gap-3 ps-[1.125rem]">
        {long && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
            className="underline decoration-border underline-offset-4 opacity-80 transition hover:text-ember hover:decoration-ember hover:opacity-100"
          >
            {expanded ? t('personalization.showLess') : t('personalization.showAll')}
          </button>
        )}
        {line.lineId && (
          <Link
            to={`/${line.itemType}/${line.itemId}?${EDIT_PARAM}=${encodeURIComponent(line.lineId)}#${PERSONALIZE_ANCHOR}`}
            aria-label={t('personalization.editLabel', { title: line.title })}
            className="underline decoration-border underline-offset-4 opacity-80 transition hover:text-ember hover:decoration-ember hover:opacity-100"
          >
            {t('personalization.edit')}
          </Link>
        )}
      </p>
    </div>
  );
}

/**
 * "Checkout" — a link once the server says the cart can be ordered. While the
 * prices are still being checked it says so, instead of sitting greyed out.
 */
export function CheckoutButton({
  canOrder,
  checking = false,
  className,
}: {
  canOrder: boolean;
  checking?: boolean;
  className: string;
}) {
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
    <button type="button" disabled className={cn(base, 'gap-2 opacity-50')}>
      {checking && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
      {checking ? t('cart.checkingPrices') : t('cart.checkout')}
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
