import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, Heart, Package, Trash2 } from 'lucide-react';
import { formatPrice } from '@/app/lib/format';
import PageFrame from '@/app/components/PageFrame';
import AddToCartButton, { StockLabel } from '@/app/cart/AddToCartButton';
import { EmptyCartLinks } from '@/app/cart/CartLineParts';
import { useOptionalCustomer } from '@/app/auth/CustomerContext';
import { useWishlist } from '@/app/wishlist/WishlistContext';
import { removeFromWishlistWithUndo } from '@/app/wishlist/WishlistButton';

export default function WishlistPage() {
  const { t } = useTranslation();
  const wishlist = useWishlist();
  const signedIn = Boolean(useOptionalCustomer()?.customer);

  if (wishlist.items.length === 0) {
    return (
      <PageFrame compact>
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 text-center">
          <Heart className="h-10 w-10 opacity-50" strokeWidth={1.5} />
          <h1 className="text-3xl tracking-[0.05em]">{t('wishlist.emptyTitle')}</h1>
          <p className="opacity-70">{t('wishlist.emptyText')}</p>
          <EmptyCartLinks />
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl tracking-[0.05em]">{t('wishlist.title')}</h1>
          <p className="mt-2 text-sm opacity-70">
            {t('wishlist.itemCount', { count: wishlist.count })}
          </p>
        </div>
        {!signedIn && (
          <p className="text-sm opacity-75">
            <Link to="/account/login" className="text-ember underline-offset-4 hover:underline">
              {t('account.signIn')}
            </Link>{' '}
            {t('wishlist.signInHint')}
          </p>
        )}
      </div>

      <ul className="divide-y divide-border rounded-sm border border-border bg-card">
        {wishlist.items.map((item) => {
          // The cart keeps its own snapshot; it has no use for addedAt.
          const { addedAt: _addedAt, ...cartable } = item;
          const href = `/${item.itemType}/${item.itemId}`;
          const Icon = item.itemType === 'book' ? BookOpen : Package;
          return (
            <li key={`${item.itemType}-${item.itemId}`} className="flex gap-4 p-4">
              <Link
                to={href}
                className="h-24 w-16 shrink-0 overflow-hidden rounded-sm border border-border bg-background"
                tabIndex={-1}
                aria-hidden="true"
              >
                {item.coverImageUrl ? (
                  <img
                    src={item.coverImageUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center opacity-50">
                    <Icon className="h-5 w-5" />
                  </span>
                )}
              </Link>

              <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <Link to={href} className="leading-snug hover:text-ember">
                    {item.title}
                  </Link>
                  {item.subtitle && (
                    <p className="truncate text-sm italic opacity-70">{item.subtitle}</p>
                  )}
                  <p className="mt-1 text-sm opacity-80">{formatPrice(item.price)}</p>
                  <StockLabel
                    stockStatus={item.stockStatus}
                    stockRemaining={null}
                    className="mt-1 block text-xs"
                  />
                </div>

                <div className="flex items-center gap-4 sm:flex-col sm:items-end">
                  <AddToCartButton size="sm" className="min-w-36" item={cartable} />
                  <button
                    type="button"
                    onClick={() => removeFromWishlistWithUndo(wishlist, item, t)}
                    className="inline-flex items-center gap-1 text-xs text-destructive opacity-80 transition hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t('cart.remove')}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <Link to="/catalog" className="mt-6 block text-center text-sm opacity-75 hover:opacity-100">
        {t('cart.continueShopping')}
      </Link>
    </PageFrame>
  );
}
