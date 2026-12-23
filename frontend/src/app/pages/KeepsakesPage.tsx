import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import { breadcrumbJsonLd } from '@/app/lib/seoShared';
import { useCategories } from '@/app/queries/categories';
import { useProductCatalog } from '@/app/queries/products';
import ProductCard from '@/app/components/ProductCard';
import CardSkeleton from '@/app/components/CardSkeleton';
import StatusMessage from '@/app/components/StatusMessage';
import PageFrame from '@/app/components/PageFrame';
import { Button } from '@/app/components/ui';
import { SelectControl } from '@/app/components/FormField';
import {
  ChoiceGroup,
  FilterSheet,
  MobileFilterBar,
  SearchBox,
  type ActiveFilter,
} from '@/app/components/ListFilters';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import { cn } from '@/app/lib/cn';
import type { CatalogSort } from '@/app/api/types';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { useCarousel } from '@/app/pages/home/useCarousel';
import { WHATSAPP_URL } from '@/app/lib/site';

// The same round arrows as the homepage "From the Shelf" row.
const ARROW_CLASS =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--button-border)] transition hover:border-ember hover:text-ember disabled:pointer-events-none disabled:opacity-30';

const SORTS = ['newest', 'priceAsc', 'priceDesc'] as const;
type Sort = (typeof SORTS)[number];

const SERVER_SORT: Record<Sort, CatalogSort> = {
  newest: 'newest',
  priceAsc: 'price_asc',
  priceDesc: 'price_desc',
};

const isSort = (value: string | null): value is Sort =>
  value !== null && (SORTS as readonly string[]).includes(value);

/**
 * Every keepsake in one place (/keepsakes): the books have /catalog, and this
 * is its twin for everything else. The categories are chips above the grid,
 * so a shopper can narrow down without leaving the page.
 *
 * The filters live in the address (?category=&q=&stock=1&sort=), so Back from
 * a product returns to the same list, and a filtered list can be shared.
 * Filter changes replace the history entry instead of adding one, so Back
 * still leaves the page in one press.
 */
export default function KeepsakesPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();

  const category = params.get('category') ?? '';
  const urlSearch = params.get('q') ?? '';
  const inStock = params.get('stock') === '1';
  const sortParam = params.get('sort');
  const sort: Sort = isSort(sortParam) ? sortParam : 'newest';

  const update = (changes: Record<string, string>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true, preventScrollReset: true }
    );
  const setCategory = (value: string) => update({ category: value });
  const setInStock = (value: boolean) => update({ stock: value ? '1' : '' });
  const setSort = (value: Sort) => update({ sort: value === 'newest' ? '' : value });

  // The box updates as you type; the address (and so the query) follows once
  // typing pauses. If the address changes some other way (a link to plain
  // /keepsakes), the box follows it.
  const [search, setSearch] = useState(urlSearch);
  const debouncedSearch = useDebouncedValue(search);
  const [seenUrlSearch, setSeenUrlSearch] = useState(urlSearch);
  if (urlSearch !== seenUrlSearch) {
    setSeenUrlSearch(urlSearch);
    if (urlSearch !== debouncedSearch.trim()) setSearch(urlSearch);
  }
  useEffect(() => {
    if (debouncedSearch.trim() !== urlSearch) update({ q: debouncedSearch.trim() });
    // Only the typed text should write the address; `update` is new each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const [filtersOpen, setFiltersOpen] = useState(false);

  usePageMeta({
    title: t('keepsakes.title'),
    description: t('keepsakes.metaDescription'),
    path: '/keepsakes',
    jsonLd: breadcrumbJsonLd(window.location.origin, [
      { name: t('nav.home'), path: '/' },
      { name: t('keepsakes.title'), path: '/keepsakes' },
    ]),
  });

  const categories = useCategories(i18n.language).data ?? [];

  const productsQuery = useProductCatalog({
    lang: i18n.language,
    category,
    search: urlSearch,
    inStock: inStock ? 'true' : '',
    sort: SERVER_SORT[sort],
  });
  const pages = productsQuery.data?.pages ?? [];
  const products = pages.flatMap((page) => page.products);
  // Every page reports the same total; the newest one is the freshest.
  const total = pages.at(-1)?.total ?? 0;
  const loading = productsQuery.isPending;
  const error = productsQuery.isError ? getErrorMessage(productsQuery.error) : '';

  const sortLabel = (value: string) => t(`category.sort.${value}`);

  // The category is always on show in the chip row, so the phone chips under
  // the search only carry what's tucked away in the Filters sheet.
  const activeFilters = [
    inStock && {
      key: 'inStock',
      label: t('catalog.filter.inStock'),
      clear: () => setInStock(false),
    },
    sort !== 'newest' && {
      key: 'sort',
      label: sortLabel(sort),
      clear: () => setSort('newest'),
    },
  ].filter(Boolean) as ActiveFilter[];
  const filtering = activeFilters.length > 0 || Boolean(category) || urlSearch !== '';
  const clearAll = () => {
    setSearch('');
    setParams(new URLSearchParams(), { replace: true, preventScrollReset: true });
  };

  const searchBox = (pill = false) => (
    <SearchBox
      value={search}
      onChange={setSearch}
      placeholder={t('keepsakes.search')}
      pill={pill}
    />
  );

  // Search, stock and sort share one shape on wider screens: the same height,
  // rounded ends and border, so the toolbar reads as one set.
  const pillClass = (selected = false) =>
    cn(
      'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ember/30',
      selected
        ? 'border-ember bg-ember/10 text-ember'
        : 'border-border bg-card hover:border-ember/50 hover:text-ember'
    );

  // The categories as words with an ember underline, like the "From the
  // Shelf" tabs on the homepage: quieter than a wall of bordered pills.
  const tabClass = (selected: boolean) =>
    cn(
      'shrink-0 border-b-2 py-2 text-sm transition focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ember/40 sm:text-[15px]',
      selected
        ? 'border-ember text-ember'
        : 'border-transparent opacity-65 hover:text-ember hover:opacity-100'
    );

  const tabs = useCarousel(categories.length);
  // Fade whichever end has more tabs hidden past it.
  const fadeMask = `linear-gradient(to right, ${tabs.atStart ? '#000' : 'transparent'}, #000 2.5rem, #000 calc(100% - 2.5rem), ${tabs.atEnd ? '#000' : 'transparent'})`;

  // The line names the shelf you're on: the chosen category ("The Letter Desk
  // · 1 item"), or "All keepsakes" with none chosen. The tab above says what
  // the things are; this says where you are.
  const selectedCategory = categories.find((item) => item.slug === category);
  const shelfName = category ? selectedCategory?.name : t('nav.viewAllProducts');
  const showCount = !loading && !error;
  const countLine = (shelfName || showCount) && (
    <p className="flex items-baseline gap-2" aria-live="polite">
      {shelfName && <span className="text-xl">{shelfName}</span>}
      {shelfName && showCount && (
        <span aria-hidden="true" className="opacity-40">
          ·
        </span>
      )}
      {showCount && (
        <span className="text-sm opacity-60">{t('category.itemCount', { count: total })}</span>
      )}
    </p>
  );

  return (
    <PageFrame>
      <section className="mx-auto max-w-6xl">
        {/* A centred title page: the name, a hairline-and-diamond ornament,
            and one italic line, in the hero's voice. */}
        <header className="mx-auto mb-5 max-w-2xl text-center sm:mb-7">
          <h1 className="text-4xl tracking-snug sm:text-6xl">{t('keepsakes.title')}</h1>
          <div aria-hidden="true" className="mx-auto mt-3 flex max-w-[10rem] items-center gap-2">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70" />
            <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/70" />
          </div>
          <p className="mt-3 text-pretty text-lg italic leading-8 opacity-75 sm:text-xl">
            {t('keepsakes.intro')}
          </p>
        </header>

        {/* The categories: always one row, centred when it fits. When it
            doesn't, it scrolls sideways, the clipped edge fades out, and
            mouse users get arrows (touch screens just swipe). */}
        {categories.length > 1 && (
          <div className="mb-4 flex items-center gap-3 border-b border-border/70 md:mb-0">
            {tabs.overflowing && (
              <button
                type="button"
                onClick={() => tabs.scrollBy(-1)}
                disabled={tabs.atStart}
                aria-label={t('keepsakes.scrollBack')}
                className={cn(ARROW_CLASS, 'pointer-coarse:hidden')}
              >
                ‹
              </button>
            )}
            <div
              ref={tabs.ref}
              role="group"
              aria-label={t('keepsakes.categoriesLabel')}
              className="no-scrollbar -mx-4 min-w-0 flex-1 overflow-x-auto px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0"
              style={
                tabs.overflowing ? { maskImage: fadeMask, WebkitMaskImage: fadeMask } : undefined
              }
            >
              <div className="mx-auto flex w-max gap-6 md:gap-7">
                <button
                  type="button"
                  aria-pressed={!category}
                  onClick={() => setCategory('')}
                  className={tabClass(!category)}
                >
                  {t('keepsakes.allCategories')}
                </button>
                {categories.map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    aria-pressed={category === item.slug}
                    onClick={() => setCategory(category === item.slug ? '' : item.slug)}
                    className={tabClass(category === item.slug)}
                  >
                    {/* The tagline says what the thing is ("Phone covers"); the
                        name alone is poetic. Same label as the nav menu. */}
                    {item.tagline || item.name}
                  </button>
                ))}
              </div>
            </div>
            {tabs.overflowing && (
              <button
                type="button"
                onClick={() => tabs.scrollBy(1)}
                disabled={tabs.atEnd}
                aria-label={t('keepsakes.scrollForward')}
                className={cn(ARROW_CLASS, 'pointer-coarse:hidden')}
              >
                ›
              </button>
            )}
          </div>
        )}

        {/* Tablet and up: the count on the left, and search, stock and sort as
            one quiet toolbar on the right, each at a fixed width. */}
        <div className="hidden items-center justify-between gap-4 py-4 md:flex">
          {countLine || <span />}
          <div className="flex items-center gap-3">
            <div className="w-60">{searchBox(true)}</div>
            <button
              type="button"
              aria-pressed={inStock}
              onClick={() => setInStock(!inStock)}
              className={cn(pillClass(inStock), 'px-4')}
            >
              {inStock && <Check aria-hidden="true" className="h-3.5 w-3.5" />}
              {t('catalog.filter.inStock')}
            </button>
            <SelectControl
              value={sort}
              aria-label={t('category.sort.label')}
              onChange={(event) => setSort(event.target.value as Sort)}
              className={cn(pillClass(), 'w-44 cursor-pointer ps-4')}
            >
              {SORTS.map((value) => (
                <option key={value} value={value}>
                  {sortLabel(value)}
                </option>
              ))}
            </SelectControl>
          </div>
        </div>

        {/* Phones: search + Filters, kept in reach under the header. */}
        <MobileFilterBar
          search={searchBox()}
          activeFilters={activeFilters}
          filtersOpen={filtersOpen}
          onOpenFilters={() => setFiltersOpen(true)}
        />
        <div className="mb-4 md:hidden">{countLine}</div>

        {error && <StatusMessage tone="error">{error}</StatusMessage>}
        {!loading && !error && products.length === 0 && (
          <div className="mx-auto max-w-md py-16 text-center">
            <p className="text-xl">{filtering ? t('category.noMatches') : t('category.empty')}</p>
            {filtering ? (
              <Button variant="outline" className="mt-6" onClick={clearAll}>
                {t('catalog.clearFilters')}
              </Button>
            ) : (
              <p className="mt-3 leading-7 opacity-75">
                <Link
                  to="/catalog"
                  className="text-ember underline decoration-ember/40 underline-offset-4 hover:decoration-ember"
                >
                  {t('cart.browse')}
                </Link>{' '}
                {t('category.orAsk')}{' '}
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ember underline decoration-ember/40 underline-offset-4 hover:decoration-ember"
                >
                  {t('catalog.askUsLink')}
                </a>
              </p>
            )}
          </div>
        )}

        {/* Four across at most: keepsakes are bought by their photo, so the
            photos get room. */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4 lg:gap-x-8">
          {loading
            ? Array.from({ length: 8 }).map((_, index) => (
                <CardSkeleton key={index} aspect="aspect-[4/5]" />
              ))
            : products.map((product) => <ProductCard key={product._id} product={product} />)}
        </div>

        {!loading && !error && productsQuery.hasNextPage && (
          <div className="mt-12 flex flex-col items-center gap-3">
            <p className="text-sm opacity-60">
              {t('catalog.showingOf', { shown: products.length, total })}
            </p>
            <Button
              variant="outline"
              onClick={() => void productsQuery.fetchNextPage()}
              disabled={productsQuery.isFetchingNextPage}
            >
              {productsQuery.isFetchingNextPage ? t('catalog.loadingMore') : t('category.loadMore')}
            </Button>
          </div>
        )}
      </section>

      <FilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        canClear={activeFilters.length > 0}
        onClearAll={() => update({ stock: '', sort: '' })}
        resultLabel={
          loading ? t('category.showItemsLoading') : t('category.showItems', { count: total })
        }
      >
        <ChoiceGroup
          title={t('category.sort.label')}
          value={sort}
          onChange={(value) => setSort(value as Sort)}
          options={SORTS.map((item) => ({ value: item, label: sortLabel(item) }))}
        />
        <ChoiceGroup
          title={t('catalog.filter.availability')}
          value={inStock ? 'true' : ''}
          onChange={(value) => setInStock(value === 'true')}
          options={[
            { value: '', label: t('category.filter.allItems') },
            { value: 'true', label: t('catalog.filter.inStock') },
          ]}
        />
      </FilterSheet>
    </PageFrame>
  );
}
