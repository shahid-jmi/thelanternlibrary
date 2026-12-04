import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen } from 'lucide-react';
import type { PublicBook } from '@/app/api/types';
import { isOnSale } from '@/app/lib/pricing';
import PriceTag, { SaleBadge } from '@/app/components/PriceTag';
import { isNewArrival } from '@/app/lib/newArrivals';
import NewArrivalBadge from '@/app/components/NewArrivalBadge';
import AddToCartButton from '@/app/cart/AddToCartButton';
import WishlistButton from '@/app/wishlist/WishlistButton';

export default function BookCard({
  book,
  aspect = 'aspect-[2/3]',
  compact = false,
}: {
  book: PublicBook;
  /** Cover shape; the mixed featured row uses one shape for books and products. */
  aspect?: string;
  /** Shorter homepage card: no genre/language tags, one-line title. */
  compact?: boolean;
}) {
  const { t } = useTranslation();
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
    <div
      className={`group relative flex h-full flex-col focus-within:ring-2 focus-within:ring-ember/50 overflow-hidden rounded-sm border border-border/70 bg-card p-2 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_6px_18px_rgba(46,26,8,0.07)] backdrop-blur-md sm:p-3 transition duration-300 hover:-translate-y-1 hover:border-ember/60 hover:shadow-[0_2px_4px_rgba(46,26,8,0.08),0_14px_30px_rgba(46,26,8,0.12)] ${
        isMuted ? 'opacity-60 grayscale hover:opacity-80' : ''
      }`}
    >
      <div className={`relative ${aspect} overflow-hidden rounded-sm bg-background`}>
        {book.coverImage?.url ? (
          <img
            src={book.coverImage.thumbUrl}
            // Cards show the small copy; very wide/retina screens may pick the large one.
            srcSet={`${book.coverImage.thumbUrl} 480w, ${book.coverImage.url} 1200w`}
            sizes="(min-width: 1024px) 220px, (min-width: 640px) 30vw, 45vw"
            loading="lazy"
            decoding="async"
            alt={book.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center opacity-60 sm:gap-3 sm:p-6">
            <BookOpen className="h-8 w-8" />
            <span className="line-clamp-3 text-xs sm:text-sm">{book.title}</span>
          </div>
        )}
        {onSale ? <SaleBadge /> : showNew && <NewArrivalBadge />}
        <WishlistButton item={item} />
        {/* Unavailable cards are greyed out; screen readers still get the reason. */}
        {isMuted && (
          <span className="sr-only">
            {isOutOfStock ? t('cart.outOfStock') : t('admin.dashboard.unavailable')}
          </span>
        )}
      </div>
      <div
        className={`flex flex-1 flex-col px-0.5 pb-0.5 sm:px-1 sm:pb-1 ${compact ? 'pt-2.5 sm:pt-3' : 'pt-3 sm:pt-4'}`}
      >
        {!compact && (
          <div className="flex flex-wrap gap-1 sm:gap-1.5">
            <span className="rounded-full bg-ember px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-ember-foreground sm:px-2.5">
              {t(`genre.${book.genre}`)}
            </span>
            {/* Phones: genre only, so the narrow card isn't crowded with pills. */}
            <span className="hidden rounded-full bg-accent/15 px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-accent sm:inline sm:px-2.5">
              {t(`bookLanguage.${book.language}`)}
            </span>
          </div>
        )}
        <h2
          className={`line-clamp-2 text-sm leading-snug transition group-hover:text-ember ${compact ? 'sm:line-clamp-1 sm:text-base' : 'mt-2 sm:text-lg'}`}
        >
          <Link
            to={`/book/${book.slug}`}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {book.title}
          </Link>
        </h2>
        <p className="mt-1 truncate text-xs italic opacity-75 sm:text-sm">{book.author}</p>
        <p className="mt-auto pt-1.5 sm:pt-2">
          <PriceTag
            price={book.price}
            compareAtPrice={book.compareAtPrice}
            className="text-[15px] text-ember sm:text-base sm:text-foreground"
          />
        </p>
        <AddToCartButton size="sm" className="relative z-10 mt-2 w-full" item={item} />
      </div>
    </div>
  );
}
