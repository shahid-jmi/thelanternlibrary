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
import { Eyebrow } from '@/app/components/ui';
import { NEW_ARRIVALS_PER_CATEGORY, pickNewArrivals, type ShelfItem } from '@/app/lib/newArrivals';
import { useCarousel } from './useCarousel';

const CARD_WIDTH = 'w-40 shrink-0 snap-start sm:w-44 lg:w-48';
// One shape for books and products so the mixed row lines up; 4:5 keeps the
// homepage cards short.
const CARD_ASPECT = 'aspect-[4/5]';

const ARROW_CLASS =
  'flex h-8 w-8 items-center justify-center rounded-full border border-[var(--button-border)] transition hover:border-ember hover:text-ember disabled:pointer-events-none disabled:opacity-30';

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
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <Reveal>
        <div className="mb-8">
          <Eyebrow className="mb-3">ii.</Eyebrow>
          <h2 className="text-3xl tracking-tight">{t('featured.title')}</h2>
          <p className="mt-2 italic opacity-70">{t('featured.subtitle')}</p>
        </div>
      </Reveal>

      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        {tabs.length > 0 && (
          <div
            role="tablist"
            aria-label={t('featured.title')}
            className="flex shrink-0 gap-1 rounded-full border border-border bg-card/60 p-1"
          >
            {tabs.map((tab) => {
              const selected = tab.id === activeTab?.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setChosenTab(tab.id)}
                  className={`rounded-full px-4 py-1.5 text-sm transition ${
                    selected
                      ? tab.id === 'new'
                        ? 'bg-lake text-lake-foreground'
                        : 'bg-ember text-ember-foreground'
                      : `opacity-70 hover:opacity-100 ${tab.id === 'new' ? 'hover:text-lake' : 'hover:text-ember'}`
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
        <div className="hidden h-px flex-1 bg-border sm:block" aria-hidden="true" />
        <div className="ms-auto flex shrink-0 items-center gap-3 sm:ms-0">
          {/* Touch screens swipe the row, so the arrows are for mouse users. */}
          {carousel.overflowing && (
            <div className="flex items-center gap-2 pointer-coarse:hidden">
              <button
                type="button"
                onClick={() => carousel.scrollBy(-1)}
                disabled={carousel.atStart}
                aria-label={t('featured.scrollBack', { label: activeTab?.label })}
                className={ARROW_CLASS}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => carousel.scrollBy(1)}
                disabled={carousel.atEnd}
                aria-label={t('featured.scrollForward', { label: activeTab?.label })}
                className={ARROW_CLASS}
              >
                ›
              </button>
            </div>
          )}
        </div>
      </div>

      {error ? (
        <StatusMessage tone="error">{error}</StatusMessage>
      ) : (
        <div
          ref={carousel.ref}
          role="tabpanel"
          className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-2 sm:gap-5"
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
