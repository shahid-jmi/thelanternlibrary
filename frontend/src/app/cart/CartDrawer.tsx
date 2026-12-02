import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { removeWithUndo } from '@/app/cart/removeWithUndo';
import { BookOpen, Check, Minus, Package, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useOrderQuote } from '@/app/queries/orders';
import { lockPageScroll } from '@/app/lib/scrollLock';
import { formatPrice } from '@/app/lib/format';
import { MAX_LINE_QUANTITY, useCart } from '@/app/cart/CartContext';

/**
 * Slide-out cart. Opens when something is added (or from the navbar bag) so
 * the customer can see it worked and keep browsing; the full cart page and
 * checkout are one click away.
 */
export default function CartDrawer() {
  const { t } = useTranslation();
  const cart = useCart();
  const { drawerOpen: open, closeDrawer } = cart;
  const { pathname } = useLocation();
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Keep the closed drawer out of the tab order. (React 18 has no `inert` prop.)
  useEffect(() => {
    rootRef.current?.toggleAttribute('inert', !open);
  }, [open]);

  // Only price the cart while the drawer is showing; shares its cache with
  // the cart page, so opening one after the other doesn't refetch.
  const orderLines = open ? cart.toOrderLines() : [];
  const quoteQuery = useOrderQuote(orderLines);
  const quote = open && cart.lines.length > 0 ? quoteQuery.data : undefined;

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

  const quoteLine = (itemType: string, itemId: string) =>
    quote?.lines.find((line) => line.itemType === itemType && line.itemId === itemId);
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
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                to="/catalog"
                onClick={closeDrawer}
                className="inline-flex h-11 items-center rounded-sm bg-primary px-6 text-primary-foreground transition hover:opacity-90"
              >
                {t('cart.browse')}
              </Link>
              <Link
                to="/#offer"
                onClick={closeDrawer}
                className="inline-flex h-11 items-center rounded-sm border border-[var(--button-border)] px-6 transition hover:border-ember hover:text-ember"
              >
                {t('cart.browseKeepsakes')}
              </Link>
            </div>
          </div>
        ) : (
          <>
            {cart.justAdded &&
              cart.lines.some((l) => `${l.itemType}:${l.itemId}` === cart.justAdded) && (
                <p className="flex items-center gap-2 border-b border-border/60 bg-ember/10 px-5 py-2.5 text-sm text-ember">
                  <Check className="h-4 w-4" />
                  {t('cart.added')}
                </p>
              )}
            <ul className="flex-1 divide-y divide-border/70 overflow-y-auto overscroll-contain px-5">
              {cart.lines.map((line) => {
                const key = `${line.itemType}:${line.itemId}`;
                const priced = quoteLine(line.itemType, line.itemId);
                const maxQuantity = Math.min(
                  MAX_LINE_QUANTITY,
                  priced?.available ?? MAX_LINE_QUANTITY
                );
                const unitPrice = priced?.unitPrice ?? line.price;
                const title = priced?.title ?? line.title;
                const href = line.itemType === 'book' ? `/book/${line.itemId}` : null;

                return (
                  <li
                    key={key}
                    className={`flex gap-3 py-4 ${key === cart.justAdded ? 'animate-[cart-flash_1.2s_ease-out]' : ''}`}
                  >
                    <div className="h-20 w-14 shrink-0 overflow-hidden rounded-sm border border-border bg-card">
                      {line.coverImageUrl ? (
                        <img
                          src={line.coverImageUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center opacity-50">
                          {line.itemType === 'book' ? (
                            <BookOpen className="h-4 w-4" />
                          ) : (
                            <Package className="h-4 w-4" />
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          {href ? (
                            <Link to={href} className="text-sm leading-snug hover:text-ember">
                              {title}
                            </Link>
                          ) : (
                            <p className="text-sm leading-snug">{title}</p>
                          )}
                          {line.subtitle && (
                            <p className="truncate text-xs italic opacity-65">{line.subtitle}</p>
                          )}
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
                        <div
                          className="inline-flex items-center rounded-sm border border-border"
                          aria-label={t('cart.quantity')}
                        >
                          <button
                            type="button"
                            aria-label={t('cart.decrease')}
                            disabled={line.quantity <= 1}
                            onClick={() =>
                              cart.setQuantity(line.itemType, line.itemId, line.quantity - 1)
                            }
                            className="flex h-10 w-10 items-center justify-center transition hover:bg-secondary disabled:opacity-40 sm:h-7 sm:w-7"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm sm:w-7 sm:text-xs">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={t('cart.increase')}
                            disabled={line.quantity >= maxQuantity}
                            onClick={() =>
                              cart.setQuantity(line.itemType, line.itemId, line.quantity + 1)
                            }
                            className="flex h-10 w-10 items-center justify-center transition hover:bg-secondary disabled:opacity-40 sm:h-7 sm:w-7"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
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
              <p className="text-xs opacity-65">
                {quote?.freeDeliveryRemaining
                  ? t('cart.freeDeliveryHint', {
                      amount: formatPrice(quote.freeDeliveryRemaining),
                    })
                  : `${t('cart.delivery')}: ${t('cart.deliveryAtCheckout')}`}
              </p>
              {quote && !quote.canOrder && (
                <p className="text-xs text-destructive">{t('cart.fixProblems')}</p>
              )}
              {quote?.canOrder ? (
                <Link
                  to="/checkout"
                  className="flex h-11 w-full items-center justify-center rounded-sm bg-primary px-6 text-primary-foreground transition hover:opacity-90"
                >
                  {t('cart.checkout')}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="flex h-11 w-full items-center justify-center rounded-sm bg-primary px-6 text-primary-foreground opacity-50"
                >
                  {t('cart.checkout')}
                </button>
              )}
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
