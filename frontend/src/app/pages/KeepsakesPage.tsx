import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import { breadcrumbJsonLd } from '@/app/lib/seoShared';
import { useProductCatalog } from '@/app/queries/products';
import ProductCard from '@/app/components/ProductCard';
import CardSkeleton from '@/app/components/CardSkeleton';
import RetryMessage from '@/app/components/RetryMessage';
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
import { pickParam, useUrlFilters } from '@/app/lib/useUrlFilters';
import { cn } from '@/app/lib/cn';
import type { CatalogSort } from '@/app/api/types';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { ShelfCount, ShelfTitle, shelfPillClass } from '@/app/components/ShelfLayout';
import CategoryTabs from '@/app/components/CategoryTabs';
import { WHATSAPP_URL } from '@/app/lib/site';
import ShelfGrid from '@/app/components/ShelfGrid';
import { FIRST_ROW_PRIORITY } from '@/app/components/ShopCard';

const SORTS = ['newest', 'priceAsc', 'priceDesc'] as const;
type Sort = (typeof SORTS)[number];

const SERVER_SORT: Record<Sort, CatalogSort> = {
  newest: 'newest',
  priceAsc: 'price_asc',
  priceDesc: 'price_desc',
};

/**
 * Every keepsake in one place (/keepsakes): the books have /catalog, and this
 * is its twin for everything else. The categories are tabs above the grid,
 * so a shopper can narrow down without leaving the page. The filters live in
 * the address (?q=&stock=1&sort=): see useUrlFilters. Each category has its
 * own page, which the tabs open (see CategoryTabs).
 */
export default function KeepsakesPage() {
  const { t, i18n } = useTranslation();
  const { params, update, search, setSearch, urlSearch, clearAll } = useUrlFilters();

  // Older links filtered this page by ?category=; that shelf is its own page now.
  const legacyCategory = params.get('category');
  const inStock = params.get('stock') === '1';
  const sort = pickParam<Sort>(params.get('sort'), SORTS, 'newest');
  const setInStock = (value: boolean) => update({ stock: value ? '1' : '' });
  const setSort = (value: Sort) => update({ sort: value === 'newest' ? '' : value });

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

  const productsQuery = useProductCatalog({
    lang: i18n.language,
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
  const filtering = activeFilters.length > 0 || urlSearch !== '';

  const searchBox = (pill = false) => (
    <SearchBox
      value={search}
      onChange={setSearch}
      placeholder={t('keepsakes.search')}
      pill={pill}
    />
  );

  const shelfName = t('nav.viewAllProducts');
  const showCount = !loading && !error;
  const countLine = (
    <ShelfCount
      name={shelfName}
      count={showCount ? t('category.itemCount', { count: total }) : undefined}
    />
  );

  if (legacyCategory) {
    const rest = new URLSearchParams(params);
    rest.delete('category');
    const query = rest.toString();
    return (
      <Navigate
        replace
        to={`/category/${encodeURIComponent(legacyCategory)}${query ? `?${query}` : ''}`}
      />
    );
  }

  return (
    <PageFrame>
      <section className="mx-auto max-w-6xl">
        <ShelfTitle title={t('keepsakes.title')} intro={t('keepsakes.intro')} />

        <CategoryTabs current="" />

        {/* Tablet and up: the count on the left, and search, stock and sort as
            one quiet toolbar on the right, each at a fixed width. */}
        <div className="hidden items-center justify-between gap-4 py-4 md:flex">
          <div>{countLine}</div>
          <div className="flex items-center gap-3">
            <div className="w-60">{searchBox(true)}</div>
            <button
              type="button"
              aria-pressed={inStock}
              onClick={() => setInStock(!inStock)}
              className={cn(shelfPillClass(inStock), 'px-4')}
            >
              {inStock && <Check aria-hidden="true" className="h-3.5 w-3.5" />}
              {t('catalog.filter.inStock')}
            </button>
            <SelectControl
              value={sort}
              aria-label={t('category.sort.label')}
              onChange={(event) => setSort(event.target.value as Sort)}
              className={cn(shelfPillClass(), 'w-44 cursor-pointer ps-4')}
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

        {error && (
          <RetryMessage
            message={error}
            retrying={productsQuery.isFetching}
            onRetry={() => void productsQuery.refetch()}
          />
        )}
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
        <ShelfGrid>
          {loading
            ? Array.from({ length: 8 }).map((_, index) => (
                <CardSkeleton key={index} aspect="aspect-[4/5]" print />
              ))
            : products.map((product, index) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  priority={index < FIRST_ROW_PRIORITY}
                />
              ))}
        </ShelfGrid>

        {!loading && !error && productsQuery.hasNextPage && (
          <div className="mt-12 flex flex-col items-center gap-3">
            <p className="text-sm opacity-70">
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
