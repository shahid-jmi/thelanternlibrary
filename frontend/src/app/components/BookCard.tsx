import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen } from 'lucide-react';
import type { PublicBook } from '@/app/api/types';
import { isOnSale } from '@/app/lib/pricing';
import PriceTag, { SaleBadge } from '@/app/components/PriceTag';
import { isNewArrival } from '@/app/lib/newArrivals';
import NewArrivalBadge from '@/app/components/NewArrivalBadge';
import AddToCartButton, { StockLabel } from '@/app/cart/AddToCartButton';
import WishlistButton from '@/app/wishlist/WishlistButton';
import { cn } from '@/app/lib/cn';
import {
  CardFooter,
  MUTED_IMAGE,
  MUTED_TEXT,
  SoldOutStamp,
  UnavailableNote,
  cardShell,
} from '@/app/components/ShopCard';
import { itemSrcSet } from '@/app/lib/imageSizes';
import { useBookOptionNames } from '@/app/queries/bookOptions';

export default function BookCard({
  book,
  aspect = 'aspect-[2/3]',
  compact = false,
  priority = false,
}: {
  book: PublicBook;
  /** Cover shape; the mixed featured row uses one shape for books and products. */
  aspect?: string;
  /** Shorter homepage card: no genre/language tags, one-line title. */
  compact?: boolean;
  /**
   * First row of a grid, on screen as the page opens: load straight away
   * and ahead of other images, since it's usually the largest thing shown.
   */
  priority?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { genreName } = useBookOptionNames(i18n.language);
  const isOutOfStock = book.isAvailable && book.stockStatus === 'out_of_stock';
  const isMuted = !book.isAvailable || isOutOfStock;
  const showNew = !isMuted && isNewArrival(book.createdAt);
  const onSale = !isMuted && isOnSale(book);
  const item = {
    itemType: 'book' as const,
    itemId: book._id,
    title: book.title,
    subtitle: book.author,
    price: book.price,
    coverImageUrl: book.coverImage?.thumbUrl ?? null,
    isAvailable: book.isAvailable,
    stockStatus: book.stockStatus,
  };

  // The card is a <div>, not one big link, so the Add to Cart button isn't
  // nested inside an <a>. The title link stretches over the whole card
  // (after:inset-0) so clicking anywhere else still opens the book page.
  return (
    <div className={cardShell(isMuted)}>
      <div className={`relative ${aspect} overflow-hidden rounded-[2px] bg-background`}>
        {book.coverImage?.url ? (
          <img
            src={book.coverImage.thumbUrl}
            // Cards show the small copy; very wide/retina screens may pick the large one.
            srcSet={itemSrcSet(book.coverImage)}
            sizes="(min-width: 1024px) 220px, (min-width: 640px) 30vw, 45vw"
            loading={priority ? 'eager' : 'lazy'}
            // Lowercase: this React version passes it to the DOM as written.
            {...(priority ? { fetchpriority: 'high' } : {})}
            decoding="async"
            alt={book.title}
            className={cn(
              'h-full w-full object-cover transition duration-500 group-hover:scale-105',
              isMuted && MUTED_IMAGE
            )}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center opacity-65 sm:gap-3 sm:p-6">
            <BookOpen className="h-8 w-8" />
            <span className="line-clamp-3 text-xs sm:text-sm">{book.title}</span>
          </div>
        )}
        {onSale ? <SaleBadge /> : showNew && <NewArrivalBadge />}
        <WishlistButton item={item} />
        {/* Unavailable cards are greyed out and stamped; screen readers get the reason. */}
        {isMuted && (
          <>
            <SoldOutStamp label={isOutOfStock ? t('card.soldOut') : t('card.unavailable')} />
            <span className="sr-only">
              {isOutOfStock ? t('cart.outOfStock') : t('admin.dashboard.unavailable')}
            </span>
          </>
        )}
      </div>
      <div
        className={cn(
          'flex flex-1 flex-col px-0.5 sm:px-1',
          isMuted && MUTED_TEXT,
          compact ? 'pt-2.5 sm:pt-3' : 'pt-3 sm:pt-3.5'
        )}
      >
        {!compact && <p className="text-xs text-accent">{genreName(book.genre)}</p>}
        <h2
          className={`line-clamp-2 text-sm leading-snug transition group-hover:text-ember ${compact ? 'sm:line-clamp-1 sm:text-base' : 'mt-1 sm:text-lg'}`}
        >
          <Link
            to={`/book/${book.slug}`}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {book.title}
          </Link>
        </h2>
        <p className="mt-1 truncate text-xs opacity-75 sm:text-sm">{book.author}</p>
        {/* "Only 2 left", as on keepsake cards; a sold-out card is stamped instead. */}
        {!compact && book.stockStatus === 'low_stock' && (
          <StockLabel
            stockStatus={book.stockStatus}
            stockRemaining={book.stockRemaining}
            className="mt-1 text-xs"
          />
        )}
        <CardFooter
          price={
            <PriceTag
              price={book.price}
              compareAtPrice={book.compareAtPrice}
              className="text-sm text-ember sm:text-base sm:text-foreground"
            />
          }
          action={
            isMuted ? (
              <UnavailableNote>
                {isOutOfStock ? t('cart.outOfStock') : t('book.unavailable')}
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
