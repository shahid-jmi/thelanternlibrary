import { useLocation, useNavigate, useParams } from 'react-router';
import { DetailSkeleton } from '@/app/components/Skeletons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen } from 'lucide-react';
import Breadcrumbs from '@/app/components/Breadcrumbs';
import { shelfOr } from '@/app/lib/lastShelf';
import { getErrorMessage, isNotFoundError } from '@/app/api/client';
import NotFoundPage from '@/app/pages/NotFoundPage';
import LoadErrorPage from '@/app/pages/LoadErrorPage';
import { useBook, useRelatedBooks } from '@/app/queries/books';
import { useBookOptionNames } from '@/app/queries/bookOptions';
import PriceTag from '@/app/components/PriceTag';
import { RatingSummary } from '@/app/components/Stars';
import BackInStockForm from '@/app/components/BackInStockForm';
import RelatedShelf from '@/app/components/RelatedShelf';
import RecentlyViewedShelf from '@/app/components/RecentlyViewedShelf';
import ReviewsSection, { REVIEWS_ANCHOR } from '@/app/components/reviews/ReviewsSection';
import BookCard from '@/app/components/BookCard';
import PageFrame from '@/app/components/PageFrame';
import WishlistButton from '@/app/wishlist/WishlistButton';
import AddToCartButton, { StockLabel, canBuy } from '@/app/cart/AddToCartButton';
import ImageGallery from '@/app/components/ImageGallery';
import BuyBar from '@/app/cart/BuyBar';
import DeliveryNote from '@/app/cart/DeliveryNote';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { breadcrumbJsonLd, productJsonLd } from '@/app/lib/seoShared';

export default function BookDetailPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const { genreName, languageName } = useBookOptionNames(i18n.language);

  const bookQuery = useBook(id, i18n.language);
  const book = bookQuery.data ?? null;
  const error = bookQuery.isError ? getErrorMessage(bookQuery.error) : '';
  const related = useRelatedBooks(id, i18n.language).data ?? [];
  const navigate = useNavigate();
  const location = useLocation();

  // Old /book/<id> links (and slugs from before a rename) move to the
  // readable address, so there's one URL per book for sharing and search.
  useEffect(() => {
    if (book && id && id !== book.slug) {
      navigate(`/book/${book.slug}${location.search}${location.hash}`, { replace: true });
    }
  }, [book, id, navigate, location.search, location.hash]);

  const path = book ? `/book/${book.slug}` : undefined;
  usePageMeta({
    pending: !book,
    title: book ? `${book.title} by ${book.author}` : null,
    description: book?.description,
    image: book?.images[0]?.url ?? null,
    path,
    type: 'product',
    jsonLd: book
      ? [
          productJsonLd(
            {
              name: book.title,
              description: book.description,
              slug: book.slug,
              price: book.price,
              imageUrl: book.images[0]?.url ?? null,
              isAvailable: book.isAvailable,
              stockStatus: book.stockStatus,
              ratingAverage: book.ratingAverage,
              ratingCount: book.ratingCount,
              author: book.author,
            },
            `${window.location.origin}${path}`
          ),
          breadcrumbJsonLd(window.location.origin, [
            { name: t('nav.home'), path: '/' },
            { name: t('nav.catalog'), path: '/catalog' },
            { name: book.title, path: `/book/${book.slug}` },
          ]),
        ]
      : null,
  });

  if (bookQuery.isPending) {
    return (
      <DetailSkeleton
        label={t('common.loadingBook')}
        aspect="aspect-[2/3]"
        columns="lg:grid-cols-[minmax(260px,380px)_1fr]"
      />
    );
  }

  if (isNotFoundError(bookQuery.error)) return <NotFoundPage heading={t('common.bookNotFound')} />;

  if (error || !book) {
    return <LoadErrorPage message={error} onRetry={() => void bookQuery.refetch()} />;
  }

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
  return (
    <PageFrame>
      {/* The Books link returns to the list as it was left (genre, search, sort). */}
      <Breadcrumbs
        items={[
          { label: t('nav.home'), to: '/' },
          { label: t('nav.catalog'), to: shelfOr('/catalog') },
          { label: book.title },
        ]}
      />
      <section className="grid gap-8 lg:grid-cols-[minmax(260px,380px)_1fr] lg:items-start lg:gap-12">
        {/* Phones: a smaller cover, so the title and price fit the first screen. */}
        <div className="mx-auto w-full max-w-[15rem] sm:max-w-xs lg:max-w-none">
          <ImageGallery
            images={book.images}
            alt={book.title}
            aspect="aspect-[2/3]"
            fallback={
              <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center opacity-70">
                <BookOpen className="h-12 w-12" />
                <span className="text-xl">{book.title}</span>
              </div>
            }
            overlay={
              !book.isAvailable && (
                <span className="absolute start-5 top-5 rounded-sm bg-destructive px-2 py-1 text-xs uppercase tracking-[0.12em] text-destructive-foreground shadow-sm">
                  {t('book.unavailable')}
                </span>
              )
            }
          />
        </div>

        <div className="lg:py-2">
          {/* Phones: centred under the cover, like a book jacket. */}
          <div className="text-center lg:text-start">
            <p className="mb-3 text-xs uppercase tracking-widest text-accent lg:mb-4">
              · {genreName(book.genre)} ·
            </p>
            <h1 className="mb-3 text-3xl leading-tight tracking-[0.04em] sm:text-4xl lg:mb-4 lg:text-5xl">
              {book.title}
            </h1>
            <p className="mb-1 text-lg italic opacity-75 lg:text-xl">{book.author}</p>
            <p className="text-xs uppercase tracking-label opacity-70">
              {languageName(book.language)}
            </p>
            <RatingSummary
              average={book.ratingAverage}
              count={book.ratingCount}
              href={`#${REVIEWS_ANCHOR}`}
              className="mt-3"
            />
            {/* Price straight under the author, on every screen, as on product pages. */}
            <p className="mt-4 lg:mt-5">
              <PriceTag
                price={book.price}
                compareAtPrice={book.compareAtPrice}
                showPercent
                className="text-2xl tracking-[0.04em] text-ember lg:text-3xl"
              />
            </p>
          </div>

          {/* Desktop: the buttons right under the price. Phones use the bar below. */}
          <div className="mt-6 hidden lg:block">
            <div className="flex items-center gap-3">
              <AddToCartButton item={item} />
              <WishlistButton item={item} variant="inline" />
            </div>
            <StockLabel
              stockStatus={book.stockStatus}
              stockRemaining={book.stockRemaining}
              className="mt-4 block text-sm"
            />
          </div>

          {canBuy(item) && <DeliveryNote className="mt-5 text-center lg:text-start" />}

          {!canBuy(item) && (
            <BackInStockForm
              itemType="book"
              itemId={book._id}
              className="mx-auto mt-6 max-w-md lg:mx-0"
            />
          )}

          <p className="mt-8 max-w-prose whitespace-pre-line border-t border-border pt-8 text-base leading-8 opacity-85">
            {book.description}
          </p>
        </div>
      </section>

      <ReviewsSection itemType="book" itemId={book._id} />

      <RelatedShelf count={related.length}>
        {related.map((relatedBook) => (
          <BookCard key={relatedBook._id} book={relatedBook} compact />
        ))}
      </RelatedShelf>

      <RecentlyViewedShelf current={{ itemType: 'book', id: book._id }} />

      <BuyBar
        item={item}
        stockStatus={book.stockStatus}
        stockRemaining={book.stockRemaining}
        compareAtPrice={book.compareAtPrice}
      />
    </PageFrame>
  );
}
