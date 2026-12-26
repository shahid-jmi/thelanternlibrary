import { useContext } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, Package, ShoppingBag } from 'lucide-react';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import { cn } from '@/app/lib/cn';
import { toast } from '@/app/lib/toast';
import PageFrame, { InsideLayoutFrame } from '@/app/components/PageFrame';
import GoldRule from '@/app/components/GoldRule';
import { Button } from '@/app/components/ui';
import AddToCartButton, { StockLabel, canBuy } from '@/app/cart/AddToCartButton';
import { MAX_CART_LINES, useCart, useCartDrawer } from '@/app/cart/CartContext';
import { EmptyCartLinks, thumbAspect } from '@/app/cart/CartLineParts';
import { useOptionalCustomer } from '@/app/auth/CustomerContext';
import { useWishlist, type WishlistItem } from '@/app/wishlist/WishlistContext';
import WishlistButton, { removeFromWishlistWithUndo } from '@/app/wishlist/WishlistButton';
import { usePageMeta } from '@/app/lib/usePageMeta';
import ContinueShopping from '@/app/components/ContinueShopping';
import PriceTag from '@/app/components/PriceTag';
import { useCurrentWishlist, type CurrentWishlistItem } from '@/app/wishlist/useCurrentWishlist';
import LedgerSheet, { LEDGER_COVER } from '@/app/components/LedgerSheet';

// The cart keeps its own snapshot; it has no use for addedAt or the sale price.
const toCartable = ({
  addedAt: _addedAt,
  compareAtPrice: _compareAtPrice,
  ...cartable
}: CurrentWishlistItem) => cartable;
// Undo puts back the saved entry, not the page's view of it.
const toSaved = ({ compareAtPrice: _compareAtPrice, ...saved }: CurrentWishlistItem) => saved;
const hrefOf = (item: WishlistItem) => `/${item.itemType}/${item.itemId}`;

/**
 * Saved-for-later items. Desktop: a list with Add to Cart and Remove on each
 * row. Phones: a two-column grid of cards like the catalogue, the heart on
 * each cover removing it, and an "Add all to cart" bar pinned to the bottom.
 * Signed in, it sits in the account layout beside the account sidebar, with
 * the same heading as the other account sections.
 */
export default function WishlistPage() {
  const { t } = useTranslation();
  const wishlist = useWishlist();
  usePageMeta({ title: t('wishlist.title'), noindex: true });
  const cart = useCart();
  const { openDrawer } = useCartDrawer();
  const signedIn = Boolean(useOptionalCustomer()?.customer);
  // Today's prices, stock and sale prices (a guest's saved copy is never refreshed).
  const items = useCurrentWishlist(wishlist.items);
  const inAccount = useContext(InsideLayoutFrame);

  // Everything that can be bought and isn't in the cart yet, up to the room
  // the cart has left.
  const addable = items
    // Personalized items need a message first, so they're bought from their own page.
    .filter(
      (item) => canBuy(item) && !item.needsPersonalization && !cart.has(item.itemType, item.itemId)
    )
    .slice(0, Math.max(0, MAX_CART_LINES - cart.lines.length));

  const addAll = () => {
    for (const item of addable) {
      const {
        isAvailable: _isAvailable,
        stockStatus: _stockStatus,
        needsPersonalization: _needsPersonalization,
        ...line
      } = toCartable(item);
      cart.add(line);
    }
    toast.success(t('wishlist.addedAll', { count: addable.length }), {
      action: { label: t('cart.viewCart'), onClick: () => openDrawer() },
    });
  };

  if (wishlist.items.length === 0 && inAccount) {
    return (
      <PageFrame>
        <AccountHeading />
        <div className="flex flex-col items-center gap-4 rounded-sm border border-border/70 bg-card/70 px-6 py-12 text-center">
          <AutumnLeaf className="h-12 w-12 -rotate-12" />
          <h2 className="text-2xl">{t('wishlist.emptyTitle')}</h2>
          <p className="opacity-70">{t('wishlist.emptyText')}</p>
          <EmptyCartLinks />
        </div>
      </PageFrame>
    );
  }

  if (wishlist.items.length === 0) {
    return (
      <PageFrame compact>
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 text-center">
          {/* A Chinar leaf, the kind pressed between pages to keep. */}
          <AutumnLeaf className="h-14 w-14 -rotate-12" />
          <h1 className="text-3xl">{t('wishlist.emptyTitle')}</h1>
          <p className="opacity-70">{t('wishlist.emptyText')}</p>
          <EmptyCartLinks />
        </div>
      </PageFrame>
    );
  }

  const addAllLabel = t('wishlist.addAll', { count: addable.length });

  return (
    <PageFrame>
      {/* A measured column, so on wide screens a row's Add to Cart sits near
          its title instead of across the page. */}
      <div className={inAccount ? 'max-w-3xl' : 'mx-auto max-w-3xl'}>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 md:mb-8">
          {inAccount ? (
            <div>
              <AccountHeading className="mb-3" />
              <p className="text-sm opacity-70">
                {t('wishlist.itemCount', { count: wishlist.count })}
              </p>
            </div>
          ) : (
            <div>
              <h1 className="text-3xl sm:text-4xl">{t('wishlist.title')}</h1>
              <p className="mt-2 text-sm opacity-70">
                {t('wishlist.itemCount', { count: wishlist.count })}
              </p>
            </div>
          )}
          {addable.length > 0 && (
            <Button variant="ember" className="hidden md:inline-flex" onClick={addAll}>
              <ShoppingBag aria-hidden="true" className="h-4 w-4" />
              {addAllLabel}
            </Button>
          )}
        </div>

        {!signedIn && (
          <p className="mb-6 rounded-sm border border-border/70 bg-card/70 px-4 py-3 text-sm opacity-85">
            <Link
              to="/account/login?next=/wishlist"
              className="text-ember underline-offset-4 hover:underline"
            >
              {t('account.signIn')}
            </Link>{' '}
            {t('wishlist.signInHint')}
          </p>
        )}

        {/* Phones: cards, like the catalogue. */}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:hidden">
          {items.map((item) => (
            <li key={`${item.itemType}-${item.itemId}`}>
              <WishlistCard item={item} />
            </li>
          ))}
        </ul>

        {/* Tablet and up: a page of the ledger, with a bookmark ribbon for
            things kept for later. */}
        <LedgerSheet ribbon className="hidden md:block">
          {items.map((item) => {
            const href = hrefOf(item);
            return (
              <li key={`${item.itemType}-${item.itemId}`} className="flex gap-5 py-5">
                <Link
                  to={href}
                  className={cn('w-[4.5rem] shrink-0', LEDGER_COVER, thumbAspect(item.itemType))}
                  tabIndex={-1}
                  aria-hidden="true"
                >
                  <Cover item={item} />
                </Link>

                <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={href} className="leading-snug hover:text-ember">
                      {item.title}
                    </Link>
                    {item.subtitle && (
                      <p className="truncate text-sm opacity-70">{item.subtitle}</p>
                    )}
                    <p className="mt-1 text-sm">
                      <PriceTag price={item.price} compareAtPrice={item.compareAtPrice} />
                    </p>
                    <StockLabel
                      stockStatus={item.stockStatus}
                      stockRemaining={null}
                      className="mt-1 block text-xs"
                    />
                  </div>

                  <div className="flex flex-col items-end gap-4">
                    <AddToCartButton size="sm" quiet className="min-w-36" item={toCartable(item)} />
                    <button
                      type="button"
                      onClick={() => removeFromWishlistWithUndo(wishlist, toSaved(item), t)}
                      className="text-sm underline decoration-border underline-offset-4 opacity-70 transition hover:text-destructive hover:decoration-destructive hover:opacity-100"
                    >
                      {t('cart.remove')}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </LedgerSheet>

        <ContinueShopping className="tap-target mt-6 w-full justify-center text-sm opacity-75 hover:opacity-100" />
      </div>

      {/* Phones: one tap to move everything buyable into the cart. Sticky, so
          it lets go above the footer. */}
      {addable.length > 0 && (
        <div className="sticky bottom-0 z-30 -mx-4 mt-8 border-t border-border bg-card-solid px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_20px_-12px_rgb(var(--shadow-ink)/calc(0.3*var(--shadow-k)))] sm:-mx-6 sm:px-6 md:hidden">
          <Button variant="ember" className="h-12 w-full text-base" onClick={addAll}>
            <ShoppingBag aria-hidden="true" className="h-5 w-5" />
            {addAllLabel}
          </Button>
        </div>
      )}
    </PageFrame>
  );
}

/** Inside the account: the section heading the other account tabs use. */
function AccountHeading({ className = 'mb-7' }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <div className={className}>
      <h1 className="text-3xl leading-tight">{t('account.tab.wishlist')}</h1>
      <GoldRule align="start" className="mt-3 max-w-xs" />
    </div>
  );
}

function Cover({ item }: { item: WishlistItem }) {
  const Icon = item.itemType === 'book' ? BookOpen : Package;
  return item.coverImageUrl ? (
    <img
      src={item.coverImageUrl}
      alt=""
      loading="lazy"
      decoding="async"
      className="h-full w-full object-cover"
    />
  ) : (
    <span className="flex h-full items-center justify-center opacity-50">
      <Icon className="h-6 w-6" />
    </span>
  );
}

/** Phones: a catalogue-style card; the heart on the cover removes it. */
function WishlistCard({ item }: { item: CurrentWishlistItem }) {
  const href = hrefOf(item);
  const cartable = toCartable(item);
  const muted = !canBuy(item);

  return (
    <div className="flex h-full flex-col rounded-sm border border-border/70 bg-card p-2 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_6px_18px_rgb(var(--shadow-ink)/calc(0.07*var(--shadow-k)))]">
      {/* The catalogue cards' shapes: 2:3 for a book, 4:5 for a keepsake. */}
      <div
        className={cn(
          'relative overflow-hidden rounded-sm bg-background',
          thumbAspect(item.itemType)
        )}
      >
        <Link
          to={href}
          tabIndex={-1}
          aria-hidden="true"
          className={cn('block h-full', muted && 'opacity-60 grayscale')}
        >
          <Cover item={item} />
        </Link>
        <WishlistButton item={cartable} />
      </div>
      <div className="flex flex-1 flex-col px-0.5 pt-2.5">
        <Link to={href} className="line-clamp-2 text-sm leading-snug hover:text-ember">
          {item.title}
        </Link>
        {item.subtitle && <p className="mt-0.5 truncate text-xs opacity-70">{item.subtitle}</p>}
        <p className="mt-auto pt-1.5 text-sm">
          <PriceTag price={item.price} compareAtPrice={item.compareAtPrice} />
        </p>
        <StockLabel stockStatus={item.stockStatus} stockRemaining={null} className="text-xs" />
        <AddToCartButton size="sm" quiet className="mt-2 w-full" item={cartable} />
      </div>
    </div>
  );
}
