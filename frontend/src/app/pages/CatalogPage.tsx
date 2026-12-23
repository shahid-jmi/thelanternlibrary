import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BOOK_GENRES, BOOK_LANGUAGES, CATALOG_SORTS, type CatalogSort } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useBookCatalog } from '@/app/queries/books';
import { pickParam, useUrlFilters } from '@/app/lib/useUrlFilters';
import BookCard from '@/app/components/BookCard';
import CardSkeleton from '@/app/components/CardSkeleton';
import StatusMessage from '@/app/components/StatusMessage';
import PageFrame from '@/app/components/PageFrame';
import {
  ChoiceGroup,
  FilterSheet,
  MobileFilterBar,
  SearchBox,
  type ActiveFilter,
} from '@/app/components/ListFilters';
import { FilterSelect } from '@/app/components/FormControls';
import { Button } from '@/app/components/ui';
import { SelectControl, fieldClass } from '@/app/components/FormField';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { WHATSAPP_URL } from '@/app/lib/site';

/**
 * The book catalogue. Desktop/tablet: search and three dropdowns beside the
 * title. Phones: a sticky search row with a Filters button that opens a
 * bottom sheet of tap-able choices, and the active filters as removable chips
 * — so the books start near the top of the screen instead of under four
 * stacked controls.
 */
export default function CatalogPage() {
  const { t, i18n } = useTranslation();
  // The filters live in the address (?q=&genre=&language=&stock=1&sort=), so
  // Back from a book returns to the same list: see useUrlFilters.
  const { params, update, search, setSearch, urlSearch, clearAll } = useUrlFilters();
  const genre = pickParam(params.get('genre'), BOOK_GENRES, '');
  const language = pickParam(params.get('language'), BOOK_LANGUAGES, '');
  const inStock = params.get('stock') === '1';
  const sort = pickParam<CatalogSort>(params.get('sort'), CATALOG_SORTS, 'newest');
  const setGenre = (value: string) => update({ genre: value });
  const setLanguage = (value: string) => update({ language: value });
  const setInStock = (value: boolean) => update({ stock: value ? '1' : '' });
  const setSort = (value: CatalogSort) => update({ sort: value === 'newest' ? '' : value });
  const [filtersOpen, setFiltersOpen] = useState(false);
  usePageMeta({
    title: t('nav.catalog'),
    description: t('catalog.metaDescription'),
    path: '/catalog',
  });

  const booksQuery = useBookCatalog({
    lang: i18n.language,
    search: urlSearch,
    genre,
    language,
    inStock: inStock ? 'true' : '',
    sort,
  });

  const pages = booksQuery.data?.pages ?? [];
  const books = pages.flatMap((page) => page.books);
  // Every page reports the same total; the newest one is the freshest.
  const total = pages.at(-1)?.total ?? 0;
  const loading = booksQuery.isPending;
  const error = booksQuery.isError ? getErrorMessage(booksQuery.error) : '';

  // What's applied, as chips (phones) — each knows how to remove itself.
  const sortLabel = (value: string) => t(`catalog.sort.${value}`);

  const activeFilters = [
    genre && { key: 'genre', label: t(`genre.${genre}`), clear: () => setGenre('') },
    language && {
      key: 'language',
      label: t(`bookLanguage.${language}`),
      clear: () => setLanguage(''),
    },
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

  const searchBox = (
    <SearchBox value={search} onChange={setSearch} placeholder={t('catalog.search')} />
  );

  return (
    <PageFrame>
      <section className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-col gap-6 md:mb-10 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl tracking-snug sm:text-5xl">{t('catalog.title')}</h1>
            {!loading && !error && (
              <p className="mt-2 text-sm opacity-60">
                {t('catalog.resultCount', { count: total })}
              </p>
            )}
          </div>

          {/* Tablet and up: search and the three dropdowns. */}
          <div className="hidden gap-3 md:grid md:grid-cols-3 lg:grid-cols-5">
            {searchBox}
            <FilterSelect
              label={t('catalog.filter.genre')}
              allLabel={t('catalog.filter.allGenres')}
              value={genre}
              onChange={setGenre}
              values={BOOK_GENRES}
              formatLabel={(item) => t(`genre.${item}`)}
            />
            <FilterSelect
              label={t('catalog.filter.language')}
              allLabel={t('catalog.filter.allLanguages')}
              value={language}
              onChange={setLanguage}
              values={BOOK_LANGUAGES}
              formatLabel={(item) => t(`bookLanguage.${item}`)}
            />
            <label
              className={`flex h-11 cursor-pointer select-none items-center gap-2.5 !text-sm ${fieldClass(false)}`}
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
              aria-label={t('catalog.sort.label')}
              onChange={(event) => setSort(event.target.value as CatalogSort)}
              className={`h-11 cursor-pointer !text-sm ${fieldClass(false)}`}
            >
              {CATALOG_SORTS.map((value) => (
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

        {error && <StatusMessage tone="error">{error}</StatusMessage>}
        {!loading && !error && books.length === 0 && (
          <div className="mx-auto max-w-md py-16 text-center">
            <p className="text-xl">{t('catalog.noResults')}</p>
            <p className="mt-3 leading-7 opacity-75">
              {t('catalog.askUs')}{' '}
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="text-ember underline decoration-ember/40 underline-offset-4 hover:decoration-ember"
              >
                {t('catalog.askUsLink')}
              </a>
            </p>
            {(activeFilters.length > 0 || urlSearch) && (
              <Button variant="outline" className="mt-6" onClick={clearAll}>
                {t('catalog.clearFilters')}
              </Button>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5 xl:grid-cols-6">
          {loading
            ? Array.from({ length: 8 }).map((_, index) => <CardSkeleton key={index} />)
            : books.map((book) => <BookCard key={book._id} book={book} />)}
        </div>

        {!loading && !error && booksQuery.hasNextPage && (
          <div className="mt-10 flex flex-col items-center gap-3">
            <p className="text-sm opacity-60">
              {t('catalog.showingOf', { shown: books.length, total })}
            </p>
            <Button
              variant="outline"
              onClick={() => void booksQuery.fetchNextPage()}
              disabled={booksQuery.isFetchingNextPage}
            >
              {booksQuery.isFetchingNextPage ? t('catalog.loadingMore') : t('catalog.loadMore')}
            </Button>
          </div>
        )}
      </section>

      <FilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        canClear={activeFilters.length > 0}
        onClearAll={() => update({ genre: '', language: '', stock: '', sort: '' })}
        resultLabel={
          loading ? t('catalog.showBooksLoading') : t('catalog.showBooks', { count: total })
        }
      >
        <ChoiceGroup
          title={t('catalog.sort.label')}
          value={sort}
          onChange={(value) => setSort(value as CatalogSort)}
          options={CATALOG_SORTS.map((value) => ({ value, label: sortLabel(value) }))}
        />
        <ChoiceGroup
          title={t('catalog.filter.genre')}
          value={genre}
          onChange={setGenre}
          options={[
            { value: '', label: t('catalog.filter.allGenres') },
            ...BOOK_GENRES.map((item) => ({ value: item, label: t(`genre.${item}`) })),
          ]}
        />
        <ChoiceGroup
          title={t('catalog.filter.language')}
          value={language}
          onChange={setLanguage}
          options={[
            { value: '', label: t('catalog.filter.allLanguages') },
            ...BOOK_LANGUAGES.map((item) => ({ value: item, label: t(`bookLanguage.${item}`) })),
          ]}
        />
        <ChoiceGroup
          title={t('catalog.filter.availability')}
          value={inStock ? 'true' : ''}
          onChange={(value) => setInStock(value === 'true')}
          options={[
            { value: '', label: t('catalog.filter.allBooks') },
            { value: 'true', label: t('catalog.filter.inStock') },
          ]}
        />
      </FilterSheet>
    </PageFrame>
  );
}
