import { useEffect, useRef, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Heart, X } from 'lucide-react';
import EmptyShelf from '@/app/components/EmptyShelf';
import { removeWithUndo } from '@/app/cart/removeWithUndo';
import { lockPageScroll } from '@/app/lib/scrollLock';
import { useSwipeToClose } from '@/app/lib/useSwipeToClose';
import { getErrorMessage } from '@/app/api/client';
import RetryMessage from '@/app/components/RetryMessage';
import { formatPrice } from '@/app/lib/format';
import ApproxPrice from '@/app/components/ApproxPrice';
import { MAX_LINE_QUANTITY, cartLineKey, useCart, useCartDrawer } from '@/app/cart/CartContext';
import { useCartQuote } from '@/app/cart/useCartQuote';
import {
  CartLineThumb,
  CheckoutButton,
  EmptyCartLinks,
  PersonalizationSnippet,
  QuantityStepper,
} from '@/app/cart/CartLineParts';
import FreeDeliveryProgress from '@/app/cart/FreeDeliveryProgress';
import { useWishlist } from '@/app/wishlist/WishlistContext';

/**
 * The way to the wishlist from the drawer (it has no icon in the header), only
 * when something is saved. Following it closes the drawer like any link here.
 */
function WishlistLink({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const { count } = useWishlist();
  if (count === 0) return null;
  return (
    <Link
      to="/wishlist"
      className={`flex items-center justify-center gap-2 text-sm opacity-80 transition hover:text-ember hover:opacity-100 ${className}`}
    >
      <Heart aria-hidden="true" className="h-4 w-4 fill-current text-ember" />
      {t('wishlist.open', { count })}
    </Link>
  );
}

/**
 * Slide-out cart. Opens when something is added (or from the navbar bag) so
 * the customer can see it worked and keep browsing; the full cart page and
 * checkout are one click away.
 */
export default function CartDrawer() {
  const { t } = useTranslation();
  const cart = useCart();
  const { open, closeDrawer } = useCartDrawer();
  const { pathname } = useLocation();
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  // Phones: swipe the drawer back off the edge it came from to close it.
  useSwipeToClose({ panelRef, backdropRef, enabled: open, onClose: closeDrawer });

  // Keep the closed drawer out of the tab order. (React 18 has no `inert` prop.)
  useEffect(() => {
    rootRef.current?.toggleAttribute('inert', !open);
  }, [open]);

  // Only price the cart while the drawer is showing.
  // Delivery is priced at checkout, from the address (in India or abroad).
  const { quoteQuery, quote, quoteLine } = useCartQuote({ enabled: open });

  // Close when the page changes (e.g. "View cart" or a product link).
  useEffect(() => closeDrawer(), [pathname, closeDrawer]);

  // Any link followed from inside the drawer closes it too, even one to the
  // page already behind it (a line's Edit or "Add another" on its own
  // product page changes only the query or #anchor, not the path).
  // Ctrl/Cmd/Shift/middle clicks open elsewhere, so the drawer stays.
  const closeOnLink = (event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    if ((event.target as HTMLElement).closest('a[href]')) closeDrawer();
  };

  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer();
    };
    const unlockScroll = lockPageScroll();
    document.addEventListener('keydown', onKey);
    return () => {
      unlockScroll();
      document.removeEventListener('keydown', onKey);
      // Without scrolling: after a link, the page may be heading to an #anchor.
      returnFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [open, closeDrawer]);

  const subtotal =
    quote?.subtotal ?? cart.lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

  return (
    <div
      ref={rootRef}
      className={`fixed inset-0 z-[60] ${open ? '' : 'pointer-events-none invisible'}`}
      aria-hidden={!open}
    >
      <div
        ref={backdropRef}
        className={`absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity duration-300 ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={closeDrawer}
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        onClickCapture={closeOnLink}
        className={`absolute inset-y-0 end-0 flex w-full max-w-sm flex-col border-s border-border bg-background shadow-2xl touch-pan-y transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : 'ltr:translate-x-full rtl:-translate-x-full'
        }`}
      >
        <header className="flex items-center justify-between border-b border-border/80 px-5 py-4">
          <div>
            <h2 id="cart-drawer-title" className="text-xl">
              {t('cart.title')}
            </h2>
            {cart.itemCount > 0 && (
              <p className="text-xs opacity-65">{t('cart.itemCount', { count: cart.itemCount })}</p>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={closeDrawer}
            aria-label={t('cart.close')}
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border transition hover:bg-secondary sm:h-9 sm:w-9"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {cart.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <EmptyShelf className="h-14 w-auto text-accent" />
            <p className="text-lg">{t('cart.emptyTitle')}</p>
            <p className="text-sm opacity-70">{t('cart.emptyText')}</p>
            <EmptyCartLinks onNavigate={closeDrawer} />
            <WishlistLink className="mt-2" />
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-border/70 overflow-y-auto overscroll-contain px-5">
              {cart.lines.map((line) => {
                const key = cartLineKey(line);
                const priced = quoteLine(line);
                const maxQuantity = Math.min(
                  MAX_LINE_QUANTITY,
                  priced?.available ?? MAX_LINE_QUANTITY
                );
                const unitPrice = priced?.unitPrice ?? line.price;
                const title = priced?.title ?? line.title;
                const href = `/${line.itemType}/${line.itemId}`;

                return (
                  <li key={key} className="flex gap-3 py-4">
                    <CartLineThumb line={line} className="w-14 bg-card" iconClassName="h-4 w-4" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={href}
                            className="line-clamp-2 text-sm leading-snug hover:text-ember"
                          >
                            {title}
                          </Link>
                          {line.subtitle && (
                            <p className="truncate text-xs opacity-65">{line.subtitle}</p>
                          )}
                          <PersonalizationSnippet line={line} className="mt-1" />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeWithUndo(cart, line, title, t)}
                          aria-label={t('cart.removeItem', { title })}
                          className="-me-2 -mt-2.5 inline-flex h-10 shrink-0 items-center justify-center rounded-sm px-2 text-xs underline decoration-border underline-offset-4 opacity-70 transition hover:text-destructive hover:decoration-destructive hover:opacity-100 sm:-mt-1.5 sm:h-7"
                        >
                          {/* Worded, as on the cart page: a faint bin icon was easy to miss. */}
                          {t('cart.remove')}
                        </button>
                      </div>
                      {priced?.problem && (
                        <p className="text-xs text-destructive">{priced.problem}</p>
                      )}
                      <div className="mt-auto flex items-center justify-between">
                        <QuantityStepper line={line} max={maxQuantity} compact />
                        <p className="text-sm">{formatPrice(unitPrice * line.quantity)}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <footer className="space-y-3 border-t border-border/80 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="flex items-baseline justify-between">
                <span className="text-sm opacity-75">{t('cart.subtotal')}</span>
                <span className="flex items-baseline gap-2">
                  <ApproxPrice inr={subtotal} className="text-xs" />
                  <span className="text-lg">{formatPrice(subtotal)}</span>
                </span>
              </div>
              {quote && quote.deliveryCharge !== null && (
                <div className="flex items-baseline justify-between text-sm">
                  <span className="opacity-75">{t('cart.delivery')}</span>
                  <span>
                    {quote.deliveryCharge === 0
                      ? t('cart.free')
                      : formatPrice(quote.deliveryCharge)}
                    {quote.deliveryEstimate && (
                      <span className="ms-2 text-xs opacity-65">
                        {t('cart.deliveryEstimate', { estimate: quote.deliveryEstimate })}
                      </span>
                    )}
                  </span>
                </div>
              )}
              <FreeDeliveryProgress subtotal={subtotal} remaining={quote?.freeDeliveryRemaining} />
              {quote && !quote.canOrder && (
                <p className="text-xs text-destructive">{t('cart.fixProblems')}</p>
              )}
              {/* No payment/returns line here: the drawer stays a quick look, and
                  the full cart page and checkout carry it. */}
              {/* Checkout waits on the price check: say why it can't be pressed yet. */}
              {quoteQuery.isError && (
                <RetryMessage
                  message={getErrorMessage(quoteQuery.error)}
                  retrying={quoteQuery.isFetching}
                  onRetry={() => void quoteQuery.refetch()}
                />
              )}
              <CheckoutButton
                canOrder={Boolean(quote?.canOrder)}
                checking={!quote && quoteQuery.isFetching}
              />
              <div className="flex items-center justify-between text-sm">
                <Link
                  to="/cart"
                  className="underline-offset-4 opacity-80 hover:text-ember hover:underline hover:opacity-100"
                >
                  {t('cart.viewCart')}
                </Link>
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="opacity-70 transition hover:opacity-100"
                >
                  {t('cart.continueShopping')}
                </button>
              </div>
              <WishlistLink className="border-t border-border/60 pt-3" />
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
