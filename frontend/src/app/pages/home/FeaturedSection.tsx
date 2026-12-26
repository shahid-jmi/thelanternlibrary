import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useBooks } from '@/app/queries/books';
import { useProducts } from '@/app/queries/products';
import BookCard from '@/app/components/BookCard';
import ProductCard from '@/app/components/ProductCard';
import CardSkeleton from '@/app/components/CardSkeleton';
import RetryMessage from '@/app/components/RetryMessage';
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

/**
 * Most cards in a tab. A shelf is a taste of the shop, not the whole stock:
 * past this the row ends on a card that leads on to the full listings.
 */
const SHELF_LIMIT = 12;

/**
 * Products the New Arrivals tab asks for (the API's largest page): it picks a
 * few from each category, so it needs more than it shows.
 */
const NEWEST_PRODUCTS_LIMIT = 60;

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
  // Both tabs load up front, so switching never refetches, but each tab shows
  // as soon as its own two requests are back: Our Picks never waits on the
  // New Arrivals requests, or the other way round.
  const lang = i18n.language;
  const pickedBooksQuery = useBooks({
    lang,
    available: 'true',
    featured: 'true',
    pageSize: SHELF_LIMIT,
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
    pageSize: SHELF_LIMIT,
  });
  const newestProductsQuery = useProducts({
    lang,
    available: 'true',
    pageSize: NEWEST_PRODUCTS_LIMIT,
  });

  const { picks, newArrivals } = useMemo(() => {
    const pickedBooks = pickedBooksQuery.data?.books ?? [];
    const newestBooks = newestBooksQuery.data?.books ?? [];
    const pickedProducts = pickedProductsQuery.data?.products ?? [];
    const newestProducts = newestProductsQuery.data?.products ?? [];
    return {
      picks: interleave(
        pickedBooks.map((item) => ({ kind: 'book' as const, item })),
        pickedProducts.map((item) => ({ kind: 'product' as const, item }))
      ).slice(0, SHELF_LIMIT),
      newArrivals: pickNewArrivals(newestBooks, newestProducts).slice(0, SHELF_LIMIT),
    };
  }, [
    pickedBooksQuery.data,
    newestBooksQuery.data,
    pickedProductsQuery.data,
    newestProductsQuery.data,
  ]);

  // Each tab's own state, from its own two requests. A tab is offered while
  // it loads, if it failed (so it can be retried), or if it has something in
  // it; an empty one is dropped.
  const tabState = (
    pair: { isPending: boolean; isError: boolean; isFetching: boolean; refetch: () => unknown }[]
  ) => {
    const failed = pair.filter((query) => query.isError);
    return {
      loading: pair.some((query) => query.isPending) && failed.length === 0,
      failed: failed.length > 0,
      retrying: pair.some((query) => query.isFetching),
      retry: () => failed.forEach((query) => void query.refetch()),
    };
  };
  const tabs = (
    [
      {
        id: 'picks',
        label: t('featured.ourPicks'),
        items: picks,
        ...tabState([pickedBooksQuery, pickedProductsQuery]),
      },
      {
        id: 'new',
        label: t('featured.newArrivals'),
        items: newArrivals,
        ...tabState([newestBooksQuery, newestProductsQuery]),
      },
    ] as const
  ).filter((tab) => tab.loading || tab.failed || tab.items.length > 0);
  const activeTab = tabs.find((tab) => tab.id === chosenTab) ?? tabs[0];
  const items = activeTab?.items ?? [];
  const loading = activeTab?.loading ?? false;

  const carousel = useCarousel(loading ? -1 : `${activeTab?.id}:${items.length}`);

  if (!activeTab) {
    return null;
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      {/* Set like a shelf label, flush to the start edge where the row of
          cards begins: the heading and its line of voice, with the tabs under
          it on every screen, so they stay with the cards however few there
          are (the arrows, for a mouse, at the far end of the tab line).
          Breaks the run of centred headings down the page. */}
      <Reveal>
        <div className="mb-6 flex flex-col gap-5 sm:mb-8 sm:gap-6">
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

      {activeTab.failed ? (
        <RetryMessage
          message={t('home.shelvesError')}
          retrying={activeTab.retrying}
          onRetry={activeTab.retry}
        />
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
          {!loading && (
            <Reveal delay={(items.length % 6) * 60} className={CARD_WIDTH}>
              <ShelfEnd />
            </Reveal>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * The card that ends the row, so scrolling to the end leads somewhere: on to
 * the full books and keepsakes listings. The shelf mixes both, so it offers
 * both rather than one "See all" that only leads to half of it.
 */
function ShelfEnd() {
  const { t } = useTranslation();
  const linkClass =
    'group inline-flex items-center gap-2 text-lg text-ember transition hover:opacity-80';
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 rounded-sm border border-dashed border-gold/60 bg-card/60 p-4 text-center">
      <p className="text-base italic opacity-75">{t('featured.endTitle')}</p>
      <Link to="/catalog" className={linkClass}>
        {t('featured.allBooks')}
        <ShelfArrow direction="forward" />
      </Link>
      <Link to="/keepsakes" className={linkClass}>
        {t('featured.allKeepsakes')}
        <ShelfArrow direction="forward" />
      </Link>
    </div>
  );
}
