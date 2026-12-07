import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { removeWithUndo } from '@/app/cart/removeWithUndo';
import { lockPageScroll } from '@/app/lib/scrollLock';
import { formatPrice } from '@/app/lib/format';
import { MAX_LINE_QUANTITY, cartLineKey, useCart, useCartDrawer } from '@/app/cart/CartContext';
import { useCartQuote } from '@/app/cart/useCartQuote';
import { usePublicSettings } from '@/app/queries/orders';
import {
  CartLineThumb,
  CheckoutButton,
  EmptyCartLinks,
  PersonalizationSnippet,
  QuantityStepper,
} from '@/app/cart/CartLineParts';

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
  const threshold = usePublicSettings().data?.freeDeliveryThreshold ?? null;
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Keep the closed drawer out of the tab order. (React 18 has no `inert` prop.)
  useEffect(() => {
    rootRef.current?.toggleAttribute('inert', !open);
  }, [open]);

  // Only price the cart while the drawer is showing.
  const { quote, quoteLine } = useCartQuote({ enabled: open });

  // Close when the page changes (e.g. "View cart" or a product link).
  useEffect(() => closeDrawer(), [pathname, closeDrawer]);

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
      returnFocusRef.current?.focus?.();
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
        className={`absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity duration-300 ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={closeDrawer}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        className={`absolute inset-y-0 end-0 flex w-full max-w-sm flex-col border-s border-border bg-background shadow-2xl transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : 'ltr:translate-x-full rtl:-translate-x-full'
        }`}
      >
        <header className="flex items-center justify-between border-b border-border/80 px-5 py-4">
          <div>
            <h2 id="cart-drawer-title" className="text-xl tracking-[0.05em]">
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
            <ShoppingBag className="h-10 w-10 opacity-50" strokeWidth={1.5} />
            <p className="text-lg">{t('cart.emptyTitle')}</p>
            <p className="text-sm opacity-70">{t('cart.emptyText')}</p>
            <EmptyCartLinks onNavigate={closeDrawer} />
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
                    <CartLineThumb
                      line={line}
                      className="h-20 w-14 bg-card"
                      iconClassName="h-4 w-4"
                    />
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
                            <p className="truncate text-xs italic opacity-65">{line.subtitle}</p>
                          )}
                          <PersonalizationSnippet line={line} className="mt-1" />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeWithUndo(cart, line, title, t)}
                          aria-label={`${t('cart.remove')}: ${title}`}
                          className="-me-2.5 -mt-2.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm text-destructive opacity-60 transition hover:opacity-100 sm:-me-1.5 sm:-mt-1.5 sm:h-7 sm:w-7"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
                <span className="text-lg">{formatPrice(subtotal)}</span>
              </div>
              {/* Progress towards free delivery: a bar that fills as items are
                  added, then a "free delivery" note once it's reached. */}
              {threshold !== null && threshold > 0 ? (
                <div>
                  <p className="flex items-center gap-1.5 text-xs opacity-80">
                    <Truck aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-accent" />
                    {subtotal >= threshold
                      ? t('cart.freeDeliveryUnlocked')
                      : t('cart.freeDeliveryHint', {
                          amount: formatPrice(quote?.freeDeliveryRemaining ?? threshold - subtotal),
                        })}
                  </p>
                  <div
                    className="mt-2 h-1.5 overflow-hidden rounded-full bg-border/70"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={threshold}
                    aria-valuenow={Math.min(subtotal, threshold)}
                    aria-label={t('cart.freeDeliveryProgress')}
                  >
                    <div
                      className="h-full rounded-full bg-ember transition-[width] duration-500"
                      style={{ width: `${Math.min(100, (subtotal / threshold) * 100)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-xs opacity-65">
                  {`${t('cart.delivery')}: ${t('cart.deliveryAtCheckout')}`}
                </p>
              )}
              {quote && !quote.canOrder && (
                <p className="text-xs text-destructive">{t('cart.fixProblems')}</p>
              )}
              <CheckoutButton canOrder={Boolean(quote?.canOrder)} className="h-12 sm:h-11" />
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
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
