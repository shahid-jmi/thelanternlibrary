import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '@/app/api/client';
import { useBooks } from '@/app/queries/books';
import { useProducts } from '@/app/queries/products';
import BookCard from '@/app/components/BookCard';
import ProductCard from '@/app/components/ProductCard';
import CardSkeleton from '@/app/components/CardSkeleton';
import StatusMessage from '@/app/components/StatusMessage';
import Reveal from '@/app/components/Reveal';
import { NEW_ARRIVALS_PER_CATEGORY, pickNewArrivals, type ShelfItem } from '@/app/lib/newArrivals';
import ShelfArrow from '@/app/components/ShelfArrow';
import { useCarousel } from './useCarousel';

const CARD_WIDTH = 'w-40 shrink-0 snap-start sm:w-48 lg:w-56';
// One shape for books and products so the mixed row lines up; 4:5 keeps the
// homepage cards short.
const CARD_ASPECT = 'aspect-[4/5]';

const ARROW_CLASS =
  'group flex h-8 w-8 items-center justify-center rounded-full border border-[var(--button-border)] transition hover:border-ember hover:text-ember disabled:pointer-events-none disabled:opacity-30';

type Tab = 'picks' | 'new';

/** Most featured items of each kind the shelf asks for (the API's largest page). */
const FEATURED_BOOKS_LIMIT = 60;

/** Alternate books and products so neither bunches up at one end of the row. */
function interleave(books: ShelfItem[], products: ShelfItem[]): ShelfItem[] {
  const mixed: ShelfItem[] = [];
  for (let i = 0; i < Math.max(books.length, products.length); i += 1) {
    if (books[i]) mixed.push(books[i]);
    if (products[i]) mixed.push(products[i]);
  }
  return mixed;
}

/**
 * One homepage shelf with two tabs — "Our Picks" (the admin featured flag)
 * and "New Arrivals" (recently added, capped per category) — over a single
 * mixed row of compact book and product cards.
 */
export default function FeaturedSection() {
  const { t, i18n } = useTranslation();
  const [chosenTab, setChosenTab] = useState<Tab>('picks');

  // Books and products are paged, so the shelf asks for just what it shows:
  // the featured ones, and the newest (books count as one category for new
  // arrivals; products are capped per category by pickNewArrivals).
  // Both tabs load up front, so switching never refetches.
  const lang = i18n.language;
  const pickedBooksQuery = useBooks({
    lang,
    available: 'true',
    featured: 'true',
    pageSize: FEATURED_BOOKS_LIMIT,
  });
  const newestBooksQuery = useBooks({
    lang,
    available: 'true',
    pageSize: NEW_ARRIVALS_PER_CATEGORY,
  });
  const pickedProductsQuery = useProducts({
    lang,
    available: 'true',
    featured: 'true',
    pageSize: FEATURED_BOOKS_LIMIT,
  });
  const newestProductsQuery = useProducts({
    lang,
    available: 'true',
    pageSize: FEATURED_BOOKS_LIMIT,
  });
  const queries = [pickedBooksQuery, newestBooksQuery, pickedProductsQuery, newestProductsQuery];
  const loading = queries.some((query) => query.isPending);
  const failed = queries.find((query) => query.isError);
  const error = failed ? getErrorMessage(failed.error) : '';

  const { picks, newArrivals } = useMemo(() => {
    const pickedBooks = pickedBooksQuery.data?.books ?? [];
    const newestBooks = newestBooksQuery.data?.books ?? [];
    const pickedProducts = pickedProductsQuery.data?.products ?? [];
    const newestProducts = newestProductsQuery.data?.products ?? [];
    return {
      picks: interleave(
        pickedBooks.map((item) => ({ kind: 'book' as const, item })),
        pickedProducts.map((item) => ({ kind: 'product' as const, item }))
      ),
      newArrivals: pickNewArrivals(newestBooks, newestProducts),
    };
  }, [
    pickedBooksQuery.data,
    newestBooksQuery.data,
    pickedProductsQuery.data,
    newestProductsQuery.data,
  ]);

  // Only offer tabs that have something in them.
  const tabs = (
    [
      { id: 'picks', label: t('featured.ourPicks'), items: picks },
      { id: 'new', label: t('featured.newArrivals'), items: newArrivals },
    ] as const
  ).filter((tab) => loading || tab.items.length > 0);
  const activeTab = tabs.find((tab) => tab.id === chosenTab) ?? tabs[0];
  const items = activeTab?.items ?? [];

  const carousel = useCarousel(loading ? -1 : `${activeTab?.id}:${items.length}`);

  if (!loading && !error && tabs.length === 0) {
    return null;
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      {/* Set like a shelf label, flush to the start edge where the row of
          cards begins: the heading and its line of voice, with the tabs (and,
          for a mouse, the arrows) beside it on wider screens, under it on
          phones. Breaks the run of centred headings down the page. */}
      <Reveal>
        <div className="mb-6 flex flex-col gap-5 sm:mb-8 md:flex-row md:items-end md:justify-between md:gap-8">
          <div>
            <h2 className="text-3xl tracking-tight sm:text-4xl">{t('featured.title')}</h2>
            <p className="mt-2 text-lg italic opacity-70">{t('featured.subtitle')}</p>
          </div>

          {/* The tabs as words with an ember underline, like a book's running
              heads; the arrows (mouse only, when the row overflows) after them. */}
          {(tabs.length > 1 || carousel.overflowing) && (
            <div className="flex items-center gap-8">
              {tabs.length > 1 && (
                <div role="tablist" aria-label={t('featured.title')} className="flex gap-8">
                  {tabs.map((tab) => {
                    const selected = tab.id === activeTab?.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setChosenTab(tab.id)}
                        className={`border-b-2 pb-1.5 text-lg transition ${
                          selected
                            ? 'border-ember text-ember'
                            : 'border-transparent opacity-65 hover:text-ember hover:opacity-100'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}
              {carousel.overflowing && (
                <div className="ms-auto flex items-center gap-2 pointer-coarse:hidden">
                  <button
                    type="button"
                    onClick={() => carousel.scrollBy(-1)}
                    disabled={carousel.atStart}
                    aria-label={t('featured.scrollBack', { label: activeTab?.label })}
                    className={ARROW_CLASS}
                  >
                    <ShelfArrow direction="back" />
                  </button>
                  <button
                    type="button"
                    onClick={() => carousel.scrollBy(1)}
                    disabled={carousel.atEnd}
                    aria-label={t('featured.scrollForward', { label: activeTab?.label })}
                    className={ARROW_CLASS}
                  >
                    <ShelfArrow direction="forward" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </Reveal>

      {error ? (
        <StatusMessage tone="error">{error}</StatusMessage>
      ) : (
        <div
          ref={carousel.ref}
          role="tabpanel"
          // Starts at the edge, under the heading, whether or not it overflows.
          className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-2 sm:gap-6"
        >
          {loading
            ? Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className={CARD_WIDTH}>
                  <CardSkeleton aspect={CARD_ASPECT} />
                </div>
              ))
            : items.map((entry, index) => (
                <Reveal
                  key={`${activeTab?.id}-${entry.kind}-${entry.item._id}`}
                  delay={(index % 6) * 60}
                  className={CARD_WIDTH}
                >
                  {entry.kind === 'book' ? (
                    <BookCard book={entry.item} aspect={CARD_ASPECT} compact />
                  ) : (
                    <ProductCard product={entry.item} aspect={CARD_ASPECT} compact />
                  )}
                </Reveal>
              ))}
        </div>
      )}
    </section>
  );
}
