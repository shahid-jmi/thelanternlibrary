import type { ReactNode } from 'react';
import type { StockStatus } from '@/app/api/types';
import PriceTag from '@/app/components/PriceTag';
import AddToCartButton, { StockLabel, type CartableItem } from '@/app/cart/AddToCartButton';
import WishlistButton from '@/app/wishlist/WishlistButton';

/**
 * Phones and tablets: price, Add to Cart and the wishlist heart pinned to the
 * bottom of the screen on a book or product page, so buying never needs a
 * scroll past the description. It is `sticky`, not fixed: render it as the
 * last thing in the page's content and it lets go above the footer. Desktop
 * shows these beside the cover instead.
 */
export default function BuyBar({
  item,
  stockStatus,
  stockRemaining,
  compareAtPrice = null,
  action,
}: {
  item: CartableItem;
  stockStatus: StockStatus;
  stockRemaining: number | null;
  /** Crossed-out original price while on sale. */
  compareAtPrice?: number | null;
  /** Replaces Add to Cart, e.g. a personalized product's submit button. */
  action?: ReactNode;
}) {
  return (
    <div className="sticky bottom-0 z-30 -mx-4 mt-10 border-t border-border bg-card-solid/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_20px_-12px_rgb(var(--shadow-ink)/calc(0.3*var(--shadow-k)))] backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="leading-tight">
            <PriceTag
              price={item.price}
              compareAtPrice={compareAtPrice}
              className="text-xl tracking-[0.03em] text-ember"
            />
          </p>
          <StockLabel
            stockStatus={stockStatus}
            stockRemaining={stockRemaining}
            className="block truncate text-xs"
          />
        </div>
        {action ?? <AddToCartButton item={item} className="max-[360px]:px-4" />}
        <WishlistButton item={item} variant="inline" />
      </div>
    </div>
  );
}
