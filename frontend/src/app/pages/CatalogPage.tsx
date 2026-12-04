import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BOOK_GENRES, BOOK_LANGUAGES, CATALOG_SORTS, type CatalogSort } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useBookCatalog } from '@/app/queries/books';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import BookCard from '@/app/components/BookCard';
import CardSkeleton from '@/app/components/CardSkeleton';
import StatusMessage from '@/app/components/StatusMessage';
import PageFrame from '@/app/components/PageFrame';
import LanternMark from '@/app/components/LanternMark';
import {
  ChoiceGroup,
  FilterSheet,
  MobileFilterBar,
  SearchBox,
  type ActiveFilter,
} from '@/app/components/ListFilters';
import { FilterSelect } from '@/app/components/FormControls';
import { Button, Eyebrow } from '@/app/components/ui';
import { SelectControl, fieldClass } from '@/app/components/FormField';
import { usePageMeta } from '@/app/lib/usePageMeta';

const AVAILABILITY = ['true', 'false'] as const;

/**
 * The book catalogue. Desktop/tablet: search and three dropdowns beside the
 * title. Phones: a sticky search row with a Filters button that opens a
 * bottom sheet of tap-able choices, and the active filters as removable chips
 * — so the books start near the top of the screen instead of under four
 * stacked controls.
 */
export default function CatalogPage() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('');
  const [language, setLanguage] = useState('');
  const [available, setAvailable] = useState('');
  const [sort, setSort] = useState<CatalogSort>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search);
  usePageMeta({
    title: t('nav.catalog'),
    description: t('catalog.metaDescription'),
    path: '/catalog',
  });

  const booksQuery = useBookCatalog({
    lang: i18n.language,
    search: debouncedSearch,
    genre,
    language,
    available,
    sort,
  });

  const pages = booksQuery.data?.pages ?? [];
  const books = pages.flatMap((page) => page.books);
  // Every page reports the same total; the newest one is the freshest.
  const total = pages.at(-1)?.total ?? 0;
  const loading = booksQuery.isPending;
  const error = booksQuery.isError ? getErrorMessage(booksQuery.error) : '';

  const availabilityLabel = (value: string) =>
    value === 'true' ? t('admin.dashboard.available') : t('admin.dashboard.unavailable');

  // What's applied, as chips (phones) — each knows how to remove itself.
  const sortLabel = (value: string) => t(`catalog.sort.${value}`);

  const activeFilters = [
    genre && { key: 'genre', label: t(`genre.${genre}`), clear: () => setGenre('') },
    language && {
      key: 'language',
      label: t(`bookLanguage.${language}`),
      clear: () => setLanguage(''),
    },
    available && {
      key: 'available',
      label: availabilityLabel(available),
      clear: () => setAvailable(''),
    },
    sort !== 'newest' && {
      key: 'sort',
      label: sortLabel(sort),
      clear: () => setSort('newest'),
    },
  ].filter(Boolean) as ActiveFilter[];

  const clearAll = () => {
    setGenre('');
    setLanguage('');
    setAvailable('');
    setSort('newest');
    setSearch('');
  };

  const searchBox = (
    <SearchBox value={search} onChange={setSearch} placeholder={t('catalog.search')} />
  );

  return (
    <PageFrame>
      <section className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-col gap-6 md:mb-10 md:flex-row md:items-end md:justify-between">
          <div>
            <Eyebrow className="mb-2">{t('catalog.eyebrow')}</Eyebrow>
            <h1 className="text-3xl tracking-snug sm:text-5xl">{t('catalog.title')}</h1>
            {!loading && !error && (
              <p className="mt-2 text-sm italic opacity-60">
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
            <SelectControl
              value={available}
              aria-label={t('catalog.filter.allAvailability')}
              onChange={(event) => setAvailable(event.target.value)}
              className={`h-11 cursor-pointer !text-sm ${fieldClass(false)}`}
            >
              <option value="">{t('catalog.filter.allAvailability')}</option>
              <option value="true">{t('admin.dashboard.available')}</option>
              <option value="false">{t('admin.dashboard.unavailable')}</option>
            </SelectControl>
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
          <div className="py-16 text-center">
            <LanternMark className="mx-auto mb-6 h-20 w-auto text-accent opacity-70" />
            <p className="italic opacity-70">{t('catalog.noResults')}</p>
            {(activeFilters.length > 0 || search) && (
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
            <p className="text-sm italic opacity-60">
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
        onClearAll={() => {
          setGenre('');
          setLanguage('');
          setAvailable('');
          setSort('newest');
        }}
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
          value={available}
          onChange={setAvailable}
          options={[
            { value: '', label: t('catalog.filter.allAvailability') },
            ...AVAILABILITY.map((item) => ({ value: item, label: availabilityLabel(item) })),
          ]}
        />
      </FilterSheet>
    </PageFrame>
  );
}
