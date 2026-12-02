import { useTranslation } from 'react-i18next';
import { Package } from 'lucide-react';
import type { PublicProduct } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';
import { isNewArrival } from '@/app/lib/newArrivals';
import NewArrivalBadge from '@/app/components/NewArrivalBadge';

import AddToCartButton, { StockLabel } from '@/app/cart/AddToCartButton';

// TODO: once product detail pages exist, wrap the image/title in a <Link>
// to the product route (mirroring BookCard -> /book/:id).
export default function ProductCard({
  product,
  aspect = 'aspect-[4/5]',
  compact = false,
}: {
  product: PublicProduct;
  /** Image shape; the mixed featured row uses one shape for books and products. */
  aspect?: string;
  /** Shorter homepage card: category as plain text, one-line name, no stock line. */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const showNew = product.isAvailable && isNewArrival(product.createdAt);

  return (
    <div
      className={`flex h-full flex-col overflow-hidden rounded-sm border border-border/70 bg-card p-2 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_6px_18px_rgba(46,26,8,0.07)] backdrop-blur-md transition sm:p-3 ${
        product.isAvailable ? '' : 'opacity-60 grayscale'
      }`}
    >
      <div className={`relative ${aspect} overflow-hidden rounded-sm bg-background`}>
        {product.coverImage?.url ? (
          <img
            src={product.coverImage.url}
            alt={product.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center opacity-60 sm:gap-3 sm:p-6">
            <Package className="h-8 w-8" />
            <span className="line-clamp-3 text-xs sm:text-sm">{product.name}</span>
          </div>
        )}
        {showNew && <NewArrivalBadge />}
        {!product.isAvailable && (
          <span className="sr-only">{t('admin.dashboard.unavailable')}</span>
        )}
      </div>
      <div
        className={`flex flex-1 flex-col items-start px-0.5 pb-0.5 sm:px-1 sm:pb-1 ${compact ? 'pt-2.5 sm:pt-3' : 'pt-3 sm:pt-4'}`}
      >
        {compact ? (
          <>
            <h2 className="line-clamp-2 text-sm leading-snug sm:line-clamp-1 sm:text-base">
              {product.name}
            </h2>
            <p className="mt-1 truncate text-xs italic opacity-75 sm:text-sm">
              {product.category.name}
            </p>
            <p className="mt-auto pt-1.5 text-sm sm:pt-2 sm:text-base">
              {formatPrice(product.price)}
            </p>
          </>
        ) : (
          <>
            <span className="inline-block rounded-full bg-ember px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-ember-foreground sm:px-2.5">
              {product.category.name}
            </span>
            <h2 className="mt-2 line-clamp-2 text-sm leading-snug sm:text-lg">{product.name}</h2>
            <p className="mt-auto pt-1.5 text-sm sm:pt-2 sm:text-base">
              {formatPrice(product.price)}
            </p>
            <StockLabel
              stockStatus={product.stockStatus}
              stockRemaining={product.stockRemaining}
              className="mt-1 text-xs"
            />
          </>
        )}
        <AddToCartButton
          size="sm"
          className="mt-2 w-full"
          item={{
            itemType: 'product',
            itemId: product._id,
            title: product.name,
            subtitle: product.category.name,
            price: product.price,
            coverImageUrl: product.coverImage?.url ?? null,
            isAvailable: product.isAvailable,
            stockStatus: product.stockStatus,
          }}
        />
      </div>
    </div>
  );
}
