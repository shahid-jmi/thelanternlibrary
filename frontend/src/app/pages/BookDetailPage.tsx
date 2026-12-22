import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { getErrorMessage, isNotFoundError } from '@/app/api/client';
import NotFoundPage from '@/app/pages/NotFoundPage';
import { useBook, useRelatedBooks } from '@/app/queries/books';
import PriceTag from '@/app/components/PriceTag';
import { RatingSummary } from '@/app/components/Stars';
import BackInStockForm from '@/app/components/BackInStockForm';
import RelatedShelf from '@/app/components/RelatedShelf';
import RecentlyViewedShelf from '@/app/components/RecentlyViewedShelf';
import ReviewsSection, { REVIEWS_ANCHOR } from '@/app/components/reviews/ReviewsSection';
import BookCard from '@/app/components/BookCard';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import WishlistButton from '@/app/wishlist/WishlistButton';
import AddToCartButton, { StockLabel, canBuy } from '@/app/cart/AddToCartButton';
import ImageGallery from '@/app/components/ImageGallery';
import BuyBar from '@/app/cart/BuyBar';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { breadcrumbJsonLd, productJsonLd } from '@/app/lib/seoShared';

export default function BookDetailPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();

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
      <PageFrame loading>
        <Loader label={t('common.loadingBook')} />
      </PageFrame>
    );
  }

  if (isNotFoundError(bookQuery.error)) return <NotFoundPage heading={t('common.bookNotFound')} />;

  if (error || !book) {
    return (
      <PageFrame>
        <StatusMessage tone="error">{error || t('common.bookNotFound')}</StatusMessage>
      </PageFrame>
    );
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
      <Link
        to="/catalog"
        className="mb-5 inline-flex items-center gap-2 text-sm opacity-75 transition hover:opacity-100 lg:mb-8"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('book.backToCatalog')}
      </Link>
      <section className="grid gap-8 lg:grid-cols-[minmax(260px,380px)_1fr] lg:items-start lg:gap-12">
        {/* Phones: a smaller cover, so the title and price fit the first screen. */}
        <div className="mx-auto w-full max-w-[15rem] sm:max-w-xs lg:max-w-none">
          <ImageGallery
            images={book.images}
            alt={book.title}
            aspect="aspect-[2/3]"
            fallback={
              <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center opacity-60">
                <BookOpen className="h-12 w-12" />
                <span className="text-xl">{book.title}</span>
              </div>
            }
            overlay={
              !book.isAvailable && (
                <span className="absolute start-5 top-5 rounded-sm bg-destructive px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-destructive-foreground shadow-sm">
                  {t('book.unavailable')}
                </span>
              )
            }
          />
        </div>

        <div className="lg:py-2">
          {/* Phones: centred under the cover, like a book jacket. */}
          <div className="text-center lg:text-start">
            <p className="mb-3 text-[10px] uppercase tracking-widest text-accent lg:mb-4">
              · {t(`genre.${book.genre}`)} ·
            </p>
            <h1 className="mb-3 text-3xl leading-tight tracking-[0.04em] sm:text-4xl lg:mb-4 lg:text-5xl">
              {book.title}
            </h1>
            <p className="mb-1 text-lg italic opacity-75 lg:text-xl">{book.author}</p>
            <p className="text-xs uppercase tracking-label opacity-50">
              {t(`bookLanguage.${book.language}`)}
            </p>
            <RatingSummary
              average={book.ratingAverage}
              count={book.ratingCount}
              href={`#${REVIEWS_ANCHOR}`}
              className="mt-3"
            />
            <p className="mt-4 lg:hidden">
              <PriceTag
                price={book.price}
                compareAtPrice={book.compareAtPrice}
                showPercent
                className="text-2xl tracking-[0.04em] text-ember"
              />
            </p>
          </div>

          <div aria-hidden="true" className="my-6 flex items-center justify-center gap-3 lg:hidden">
            <span className="h-px w-12 bg-border" />
            <span className="h-1.5 w-1.5 rotate-45 bg-accent/60" />
            <span className="h-px w-12 bg-border" />
          </div>

          <p className="max-w-2xl text-base leading-8 opacity-85 lg:mb-10 lg:mt-8">
            {book.description}
          </p>

          {/* Desktop: price and buttons beside the cover. Phones use the bar below. */}
          <div className="hidden lg:block">
            <div className="mb-10 h-px max-w-xs bg-border" />
            <div className="flex flex-wrap items-center gap-8">
              <PriceTag
                price={book.price}
                compareAtPrice={book.compareAtPrice}
                showPercent
                className="text-3xl tracking-[0.04em] text-ember"
              />
              <div className="flex items-center gap-3">
                <AddToCartButton item={item} />
                <WishlistButton item={item} variant="inline" />
              </div>
            </div>
            <StockLabel
              stockStatus={book.stockStatus}
              stockRemaining={book.stockRemaining}
              className="mt-4 block text-sm"
            />
          </div>

          {!canBuy(item) && (
            <BackInStockForm itemType="book" itemId={book._id} className="mt-6 max-w-md" />
          )}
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
