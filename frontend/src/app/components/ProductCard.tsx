import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Package } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import type { PublicProduct } from '@/app/api/types';
import { isOnSale } from '@/app/lib/pricing';
import PriceTag, { SaleBadge } from '@/app/components/PriceTag';
import { isNewArrival } from '@/app/lib/newArrivals';
import NewArrivalBadge from '@/app/components/NewArrivalBadge';

import AddToCartButton, { StockLabel } from '@/app/cart/AddToCartButton';
import { useCategoryLabel } from '@/app/queries/categories';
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
  const { t, i18n } = useTranslation();
  const categoryLabel = useCategoryLabel(product.category, i18n.language);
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

  // Full-size cards (the keepsake grids) are a framed print: the photo on a
  // thin cream mat lifts on hover, with the words underneath on the paper and
  // no box around the whole card. Compact cards (homepage and shelves) keep
  // the boxed card so they match the book cards beside them.
  const print = !compact;

  return (
    <div
      className={cn(
        'group relative flex h-full flex-col',
        print
          ? 'rounded-sm focus-within:ring-2 focus-within:ring-ember/50 focus-within:ring-offset-4 focus-within:ring-offset-background'
          : 'overflow-hidden rounded-sm border border-border/70 bg-card p-2 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_6px_18px_rgba(46,26,8,0.07)] transition duration-300 focus-within:ring-2 focus-within:ring-ember/50 hover:-translate-y-1 hover:border-ember/60 sm:p-3',
        !product.isAvailable && 'opacity-60 grayscale hover:opacity-80'
      )}
    >
      <div
        className={cn(
          print &&
            'rounded-sm border border-border/70 bg-card p-1.5 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_6px_18px_rgba(46,26,8,0.08)] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_2px_4px_rgba(46,26,8,0.08),0_12px_28px_rgba(46,26,8,0.14)] sm:p-2'
        )}
      >
        {/* isolate + multiply (light mode): a photo shot on white takes the
          mat's cream instead of showing as a white block. */}
        <div
          className={cn(
            'relative overflow-hidden rounded-sm',
            aspect,
            print ? 'isolate bg-card' : 'bg-background'
          )}
        >
          {product.coverImage?.url ? (
            <img
              src={product.coverImage.thumbUrl}
              // Cards show the small copy; very wide/retina screens may pick the large one.
              srcSet={`${product.coverImage.thumbUrl} 480w, ${product.coverImage.url} 1200w`}
              sizes="(min-width: 1024px) 220px, (min-width: 640px) 30vw, 45vw"
              loading="lazy"
              decoding="async"
              alt={product.name}
              className={cn(
                'h-full w-full object-cover transition duration-500 group-hover:scale-105',
                print && 'mix-blend-multiply dark:mix-blend-normal'
              )}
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
      </div>
      <div
        className={`flex flex-1 flex-col items-start px-0.5 pb-0.5 sm:px-1 sm:pb-1 ${compact ? 'pt-2.5 sm:pt-3' : 'pt-3 sm:pt-4'}`}
      >
        {compact ? (
          <>
            <h2 className="line-clamp-2 text-sm leading-snug transition group-hover:text-ember sm:line-clamp-1 sm:text-base">
              <ProductLink slug={product.slug}>{product.name}</ProductLink>
            </h2>
            <p className="mt-1 truncate text-xs opacity-75 sm:text-sm">{categoryLabel}</p>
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
            <p className="text-xs text-accent">{categoryLabel}</p>
            <h2 className="mt-1 line-clamp-2 text-sm leading-snug transition group-hover:text-ember sm:text-lg">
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
        {print ? (
          <AddToCartButton size="sm" plain className="relative z-10 mt-1" item={item} />
        ) : (
          <AddToCartButton size="sm" quiet className="relative z-10 mt-2 w-full" item={item} />
        )}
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
