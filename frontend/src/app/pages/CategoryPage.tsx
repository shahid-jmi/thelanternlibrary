import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Tag } from 'lucide-react';
import { getErrorMessage, isNotFoundError } from '@/app/api/client';
import NotFoundPage from '@/app/pages/NotFoundPage';
import { breadcrumbJsonLd } from '@/app/lib/seoShared';
import { useCategory } from '@/app/queries/categories';
import { useProductCatalog } from '@/app/queries/products';
import ProductCard from '@/app/components/ProductCard';
import CardSkeleton from '@/app/components/CardSkeleton';
import StatusMessage from '@/app/components/StatusMessage';
import PageFrame from '@/app/components/PageFrame';
import Loader from '@/app/components/Loader';
import ImageTile from '@/app/components/ImageTile';
import Reveal from '@/app/components/Reveal';
import { Button } from '@/app/components/ui';
import { SelectControl, fieldClass } from '@/app/components/FormField';
import {
  ChoiceGroup,
  FilterSheet,
  MobileFilterBar,
  SearchBox,
  type ActiveFilter,
} from '@/app/components/ListFilters';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import type { CatalogSort } from '@/app/api/types';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { WHATSAPP_URL } from '@/app/lib/site';

const SORTS = ['newest', 'priceAsc', 'priceDesc'] as const;
type Sort = (typeof SORTS)[number];

// The menu's choices, and the server ordering each one asks for. Newest
// first is the default.
const SERVER_SORT: Record<Sort, CatalogSort> = {
  newest: 'newest',
  priceAsc: 'price_asc',
  priceDesc: 'price_desc',
};

export default function CategoryPage() {
  const { slug } = useParams();
  const { t, i18n } = useTranslation();

  const categoryQuery = useCategory(slug, i18n.language);
  const category = categoryQuery.data ?? null;
  const categoryError = categoryQuery.isError ? getErrorMessage(categoryQuery.error) : '';
  usePageMeta({
    pending: !category,
    title: category?.name,
    description: category?.description || category?.tagline,
    image: category?.coverImage.key ? category.coverImage.url : null,
    path: slug ? `/category/${slug}` : undefined,
    jsonLd: category
      ? breadcrumbJsonLd(window.location.origin, [
          { name: t('nav.home'), path: '/' },
          { name: t('keepsakes.title'), path: '/keepsakes' },
          { name: category.name, path: `/category/${category.slug}` },
        ])
      : null,
  });

  const [search, setSearch] = useState('');
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState<Sort>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search);

  const productsQuery = useProductCatalog({
    lang: i18n.language,
    category: slug,
    search: debouncedSearch,
    inStock: inStock ? 'true' : '',
    sort: SERVER_SORT[sort],
  });
  const pages = productsQuery.data?.pages ?? [];
  const products = pages.flatMap((page) => page.products);
  // Every page reports the same total; the newest one is the freshest.
  const total = pages.at(-1)?.total ?? 0;
  const productsLoading = productsQuery.isPending;
  const productsError = productsQuery.isError ? getErrorMessage(productsQuery.error) : '';

  const sortLabel = (value: string) => t(`category.sort.${value}`);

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
  const filtering = activeFilters.length > 0 || search.trim() !== '';
  const clearAll = () => {
    setInStock(false);
    setSort('newest');
    setSearch('');
  };

  if (categoryQuery.isPending) {
    return (
      <PageFrame loading>
        <Loader label={t('common.loadingCategory')} />
      </PageFrame>
    );
  }

  if (isNotFoundError(categoryQuery.error))
    return <NotFoundPage heading={t('common.categoryNotFound')} />;

  if (categoryError || !category) {
    return (
      <PageFrame>
        <StatusMessage tone="error">{categoryError || t('common.categoryNotFound')}</StatusMessage>
      </PageFrame>
    );
  }

  const searchBox = (
    <SearchBox
      value={search}
      onChange={setSearch}
      placeholder={t('category.search', { category: category.name })}
    />
  );

  return (
    <PageFrame>
      <nav aria-label={t('nav.breadcrumb')} className="mb-5 text-sm md:mb-8">
        <ol className="flex flex-wrap items-center gap-2 opacity-75">
          <li>
            <Link to="/" className="transition hover:text-ember hover:opacity-100">
              {t('nav.home')}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link to="/keepsakes" className="transition hover:text-ember hover:opacity-100">
              {t('keepsakes.title')}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="opacity-80">
            {category.name}
          </li>
        </ol>
      </nav>

      {/* Compact on purpose: a small framed print of the cover image (the
          same 4:5 photo as the homepage tile, so nothing is cropped) beside
          the title, short enough that the first row of products is visible
          without scrolling. */}
      <Reveal>
        <header className="mb-4 flex items-start gap-5 border-b border-border/60 pb-6 sm:items-center sm:gap-8 md:mb-8">
          <div className="w-24 shrink-0 -rotate-1 rounded-sm border border-border/70 bg-card p-1.5 shadow-[0_1px_2px_rgba(46,26,8,0.08),0_8px_22px_rgba(46,26,8,0.12)] sm:w-36 sm:p-2 lg:w-44">
            <ImageTile
              className="aspect-[4/5]"
              src={category.coverImage.url}
              placeholder={<Tag className="h-8 w-8 text-tile-accent" strokeWidth={1.25} />}
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl tracking-snug sm:text-4xl">{category.name}</h1>
            {category.tagline && (
              <p className="mt-1 text-base text-accent sm:mt-2 sm:text-lg">{category.tagline}</p>
            )}
            {category.description && (
              <p className="mt-2 max-w-3xl text-sm leading-6 opacity-75 sm:mt-3 sm:text-base sm:leading-7">
                {category.description}
              </p>
            )}
            {!productsLoading && !productsError && products.length > 0 && (
              <p className="mt-2 text-sm opacity-60 sm:mt-3">
                {t('category.itemCount', { count: total })}
              </p>
            )}
          </div>
        </header>
      </Reveal>

      {/* Tablet and up: search, availability and sort above the grid. */}
      <div className="mb-6 hidden items-center justify-between gap-3 md:flex">
        <div className="w-full max-w-xs">{searchBox}</div>
        <div className="flex gap-3">
          <label
            className={`flex h-11 cursor-pointer select-none items-center gap-2.5 whitespace-nowrap !text-sm ${fieldClass(false)}`}
          >
            <input
              type="checkbox"
              checked={inStock}
              onChange={(event) => setInStock(event.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--ember)]"
            />
            {t('catalog.filter.inStock')}
          </label>
          <SelectControl
            value={sort}
            aria-label={t('category.sort.label')}
            onChange={(event) => setSort(event.target.value as Sort)}
            className={`h-11 cursor-pointer !text-sm ${fieldClass(false)}`}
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
        search={searchBox}
        activeFilters={activeFilters}
        filtersOpen={filtersOpen}
        onOpenFilters={() => setFiltersOpen(true)}
      />

      {productsError && <StatusMessage tone="error">{productsError}</StatusMessage>}
      {!productsLoading && !productsError && products.length === 0 && (
        <div className="mx-auto max-w-md py-12 text-center">
          <p className="text-xl">{filtering ? t('category.noMatches') : t('category.empty')}</p>
          {filtering ? (
            <Button variant="outline" className="mt-6" onClick={clearAll}>
              {t('catalog.clearFilters')}
            </Button>
          ) : (
            <p className="mt-3 leading-7 opacity-75">
              <Link
                to="/keepsakes"
                className="text-ember underline decoration-ember/40 underline-offset-4 hover:decoration-ember"
              >
                {t('category.seeAll')}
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

      <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4 lg:gap-x-8">
        {productsLoading
          ? Array.from({ length: 8 }).map((_, index) => (
              <CardSkeleton key={index} aspect="aspect-[4/5]" />
            ))
          : products.map((product) => <ProductCard key={product._id} product={product} />)}
      </div>

      {!productsLoading && !productsError && productsQuery.hasNextPage && (
        <div className="mt-10 flex flex-col items-center gap-3">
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

      <FilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        canClear={activeFilters.length > 0}
        onClearAll={() => {
          setInStock(false);
          setSort('newest');
        }}
        resultLabel={
          productsLoading
            ? t('category.showItemsLoading')
            : t('category.showItems', { count: total })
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
