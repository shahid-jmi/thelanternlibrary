import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Package } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import type { PublicProduct } from '@/app/api/types';
import { isOnSale } from '@/app/lib/pricing';
import PriceTag, { SaleBadge } from '@/app/components/PriceTag';
import { isNewArrival } from '@/app/lib/newArrivals';
import NewArrivalBadge from '@/app/components/NewArrivalBadge';

import AddToCartButton, { StockLabel, canBuy } from '@/app/cart/AddToCartButton';
import {
  CardFooter,
  MUTED_IMAGE,
  MUTED_TEXT,
  SoldOutStamp,
  UnavailableNote,
  cardShell,
} from '@/app/components/ShopCard';
import { useCategoryLabel } from '@/app/queries/categories';
import WishlistButton from '@/app/wishlist/WishlistButton';
import { itemSrcSet } from '@/app/lib/imageSizes';

// Like BookCard (and built from the same ShopCard parts): the card is a
// <div> with the name link stretched over it (after:inset-0), so the whole
// card opens /product/:slug while Add to Cart stays a separate button on top.
export default function ProductCard({
  product,
  aspect = 'aspect-[4/5]',
  compact = false,
  priority = false,
}: {
  product: PublicProduct;
  /** Image shape; the mixed featured row uses one shape for books and products. */
  aspect?: string;
  /** Shorter homepage card: category as plain text, one-line name, no stock line. */
  compact?: boolean;
  /**
   * First row of a grid, on screen as the page opens: load straight away
   * and ahead of other images, since it's usually the largest thing shown.
   */
  priority?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const categoryLabel = useCategoryLabel(product.category, i18n.language);
  // Sold out or withdrawn: greyed and stamped, with no sale or new badge to compete.
  const muted = !canBuy(product);
  const outOfStock = product.isAvailable && product.stockStatus === 'out_of_stock';
  const showNew = !muted && isNewArrival(product.createdAt);
  const onSale = !muted && isOnSale(product);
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

  // The shop's one card (see ShopCard), the same as the book cards: the
  // card's own margin is the mat round the photo, then the words, then the
  // price and the action on one line.
  return (
    <div className={cardShell(muted)}>
      {/* isolate + multiply (light mode): a photo shot on white takes the
          card's cream instead of showing as a white block. */}
      <div className={cn('relative isolate overflow-hidden rounded-[2px] bg-card', aspect)}>
        {product.coverImage?.url ? (
          <img
            src={product.coverImage.thumbUrl}
            // Cards show the small copy; very wide/retina screens may pick the large one.
            srcSet={itemSrcSet(product.coverImage)}
            sizes="(min-width: 1024px) 220px, (min-width: 640px) 30vw, 45vw"
            loading={priority ? 'eager' : 'lazy'}
            // Lowercase: this React version passes it to the DOM as written.
            {...(priority ? { fetchpriority: 'high' } : {})}
            decoding="async"
            alt={product.name}
            className={cn(
              'h-full w-full object-cover mix-blend-multiply transition duration-500 group-hover:scale-105 dark:mix-blend-normal',
              muted && MUTED_IMAGE
            )}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center opacity-65 sm:gap-3 sm:p-6">
            <Package className="h-8 w-8" />
            <span className="line-clamp-3 text-xs sm:text-sm">{product.name}</span>
          </div>
        )}
        {onSale ? <SaleBadge /> : showNew && <NewArrivalBadge />}
        <WishlistButton item={item} />
        {/* Unavailable cards are greyed out and stamped; screen readers get the reason. */}
        {muted && (
          <>
            <SoldOutStamp label={outOfStock ? t('card.soldOut') : t('card.unavailable')} />
            <span className="sr-only">
              {outOfStock ? t('cart.outOfStock') : t('admin.dashboard.unavailable')}
            </span>
          </>
        )}
      </div>
      <div
        className={cn(
          'flex flex-1 flex-col px-0.5 sm:px-1',
          muted && MUTED_TEXT,
          compact ? 'pt-2.5 sm:pt-3' : 'pt-3 sm:pt-3.5'
        )}
      >
        {compact ? (
          <>
            <h2 className="line-clamp-2 text-sm leading-snug transition group-hover:text-ember sm:line-clamp-1 sm:text-base">
              <ProductLink slug={product.slug}>{product.name}</ProductLink>
            </h2>
            <p className="mt-1 truncate text-xs opacity-75 sm:text-sm">{categoryLabel}</p>
          </>
        ) : (
          <>
            <p className="text-xs text-accent">{categoryLabel}</p>
            <h2 className="mt-1 line-clamp-2 text-sm leading-snug transition group-hover:text-ember sm:text-lg">
              <ProductLink slug={product.slug}>{product.name}</ProductLink>
            </h2>
            {/* "Only 2 left"; a sold-out card is stamped instead. */}
            {product.stockStatus === 'low_stock' && (
              <StockLabel
                stockStatus={product.stockStatus}
                stockRemaining={product.stockRemaining}
                className="mt-1 text-xs"
              />
            )}
          </>
        )}
        <CardFooter
          price={
            <PriceTag
              price={product.price}
              compareAtPrice={product.compareAtPrice}
              className="text-sm text-ember sm:text-base sm:text-foreground"
            />
          }
          action={
            muted ? (
              <UnavailableNote>
                {outOfStock ? t('cart.outOfStock') : t('book.unavailable')}
              </UnavailableNote>
            ) : (
              <AddToCartButton size="sm" plain className="relative z-10" item={item} />
            )
          }
        />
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
