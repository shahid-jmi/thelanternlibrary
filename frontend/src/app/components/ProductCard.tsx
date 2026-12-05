import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Package } from 'lucide-react';
import type { PublicProduct } from '@/app/api/types';
import { isOnSale } from '@/app/lib/pricing';
import PriceTag, { SaleBadge } from '@/app/components/PriceTag';
import { isNewArrival } from '@/app/lib/newArrivals';
import NewArrivalBadge from '@/app/components/NewArrivalBadge';

import AddToCartButton, { StockLabel } from '@/app/cart/AddToCartButton';
import WishlistButton from '@/app/wishlist/WishlistButton';

// Like BookCard: the card is a <div> with the name link stretched over it
// (after:inset-0), so the whole card opens /product/:slug while Add to Cart
// stays a separate button on top.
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
  const onSale = product.isAvailable && isOnSale(product);
  const item = {
    itemType: 'product' as const,
    itemId: product._id,
    title: product.name,
    subtitle: product.category.name,
    price: product.price,
    coverImageUrl: product.coverImage?.thumbUrl ?? null,
    isAvailable: product.isAvailable,
    stockStatus: product.stockStatus,
    needsPersonalization: product.personalization !== null,
  };

  return (
    <div
      className={`group relative flex h-full flex-col overflow-hidden rounded-sm border border-border/70 bg-card p-2 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_6px_18px_rgba(46,26,8,0.07)] backdrop-blur-md transition duration-300 focus-within:ring-2 focus-within:ring-ember/50 hover:-translate-y-1 hover:border-ember/60 sm:p-3 ${
        product.isAvailable ? '' : 'opacity-60 grayscale hover:opacity-80'
      }`}
    >
      <div className={`relative ${aspect} overflow-hidden rounded-sm bg-background`}>
        {product.coverImage?.url ? (
          <img
            src={product.coverImage.thumbUrl}
            // Cards show the small copy; very wide/retina screens may pick the large one.
            srcSet={`${product.coverImage.thumbUrl} 480w, ${product.coverImage.url} 1200w`}
            sizes="(min-width: 1024px) 220px, (min-width: 640px) 30vw, 45vw"
            loading="lazy"
            decoding="async"
            alt={product.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center opacity-60 sm:gap-3 sm:p-6">
            <Package className="h-8 w-8" />
            <span className="line-clamp-3 text-xs sm:text-sm">{product.name}</span>
          </div>
        )}
        {onSale ? <SaleBadge /> : showNew && <NewArrivalBadge />}
        <WishlistButton item={item} />
        {!product.isAvailable && (
          <span className="sr-only">{t('admin.dashboard.unavailable')}</span>
        )}
      </div>
      <div
        className={`flex flex-1 flex-col items-start px-0.5 pb-0.5 sm:px-1 sm:pb-1 ${compact ? 'pt-2.5 sm:pt-3' : 'pt-3 sm:pt-4'}`}
      >
        {compact ? (
          <>
            <h2 className="line-clamp-2 text-sm leading-snug transition group-hover:text-ember sm:line-clamp-1 sm:text-base">
              <ProductLink slug={product.slug}>{product.name}</ProductLink>
            </h2>
            <p className="mt-1 truncate text-xs italic opacity-75 sm:text-sm">
              {product.category.name}
            </p>
            <p className="mt-auto pt-1.5 sm:pt-2">
              <PriceTag
                price={product.price}
                compareAtPrice={product.compareAtPrice}
                className="text-[15px] text-ember sm:text-base sm:text-foreground"
              />
            </p>
          </>
        ) : (
          <>
            <span className="inline-block rounded-full bg-ember px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-ember-foreground sm:px-2.5">
              {product.category.name}
            </span>
            <h2 className="mt-2 line-clamp-2 text-sm leading-snug transition group-hover:text-ember sm:text-lg">
              <ProductLink slug={product.slug}>{product.name}</ProductLink>
            </h2>
            <p className="mt-auto pt-1.5 sm:pt-2">
              <PriceTag
                price={product.price}
                compareAtPrice={product.compareAtPrice}
                className="text-[15px] text-ember sm:text-base sm:text-foreground"
              />
            </p>
            <StockLabel
              stockStatus={product.stockStatus}
              stockRemaining={product.stockRemaining}
              className="mt-1 text-xs"
            />
          </>
        )}
        <AddToCartButton size="sm" className="relative z-10 mt-2 w-full" item={item} />
      </div>
    </div>
  );
}

function ProductLink({ slug, children }: { slug: string; children: string }) {
  return (
    <Link
      to={`/product/${slug}`}
      className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
    >
      {children}
    </Link>
  );
}
