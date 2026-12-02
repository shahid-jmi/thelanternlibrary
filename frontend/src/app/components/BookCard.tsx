import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen } from 'lucide-react';
import type { PublicBook } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';

export default function BookCard({
  book,
  aspect = 'aspect-[2/3]',
}: {
  book: PublicBook;
  /** Cover shape; the mixed featured row uses one shape for books and products. */
  aspect?: string;
}) {
  const { t } = useTranslation();
  const isOutOfStock = book.isAvailable && book.stockStatus === 'out_of_stock';
  const isMuted = !book.isAvailable || isOutOfStock;

  return (
    <Link
      to={`/book/${book._id}`}
      className={`group flex h-full flex-col overflow-hidden rounded-sm border border-border/70 bg-card p-2 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_6px_18px_rgba(46,26,8,0.07)] backdrop-blur-md sm:p-3 transition duration-300 hover:-translate-y-1 hover:border-ember/60 hover:shadow-[0_2px_4px_rgba(46,26,8,0.08),0_14px_30px_rgba(46,26,8,0.12)] ${
        isMuted ? 'opacity-60 grayscale hover:opacity-80' : ''
      }`}
    >
      <div className={`relative ${aspect} overflow-hidden rounded-sm bg-background`}>
        {book.coverImage?.url ? (
          <img
            src={book.coverImage.url}
            alt={book.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center opacity-60 sm:gap-3 sm:p-6">
            <BookOpen className="h-8 w-8" />
            <span className="line-clamp-3 text-xs sm:text-sm">{book.title}</span>
          </div>
        )}
        {/* Unavailable cards are greyed out; screen readers still get the reason. */}
        {isMuted && (
          <span className="sr-only">
            {isOutOfStock ? t('cart.outOfStock') : t('admin.dashboard.unavailable')}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-0.5 pb-0.5 pt-3 sm:px-1 sm:pb-1 sm:pt-4">
        <div className="flex flex-wrap gap-1 sm:gap-1.5">
          <span className="rounded-full bg-ember px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-ember-foreground sm:px-2.5">
            {t(`genre.${book.genre}`)}
          </span>
          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-accent sm:px-2.5">
            {t(`bookLanguage.${book.language}`)}
          </span>
        </div>
        <h2 className="mt-2 line-clamp-2 text-sm leading-snug sm:text-lg transition group-hover:text-ember">
          {book.title}
        </h2>
        <p className="mt-1 truncate text-xs italic opacity-75 sm:text-sm">{book.author}</p>
        <p className="mt-auto pt-1.5 text-sm sm:pt-2 sm:text-base">{formatPrice(book.price)}</p>
      </div>
    </Link>
  );
}
