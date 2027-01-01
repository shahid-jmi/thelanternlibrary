import { useState } from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CATALOG_SORTS, type CatalogSort } from '@/app/api/types';
import { useBookOptionNames } from '@/app/queries/bookOptions';
import { getErrorMessage } from '@/app/api/client';
import { useBookCatalog } from '@/app/queries/books';
import { pickParam, useUrlFilters } from '@/app/lib/useUrlFilters';
import BookCard from '@/app/components/BookCard';
import CardSkeleton from '@/app/components/CardSkeleton';
import RetryMessage from '@/app/components/RetryMessage';
import PageFrame from '@/app/components/PageFrame';
import {
  ChoiceGroup,
  FilterSheet,
  MobileFilterBar,
  SearchBox,
  type ActiveFilter,
} from '@/app/components/ListFilters';
import { ShelfCount, ShelfTabs, ShelfTitle, shelfPillClass } from '@/app/components/ShelfLayout';
import { Button } from '@/app/components/ui';
import { SelectControl } from '@/app/components/FormField';
import { cn } from '@/app/lib/cn';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { WHATSAPP_URL } from '@/app/lib/site';
import ShelfGrid from '@/app/components/ShelfGrid';
import { FIRST_ROW_PRIORITY } from '@/app/components/ShopCard';

/**
 * The book catalogue, laid out as the twin of /keepsakes (see ShelfLayout):
 * a centred title page, the genres as tabs above the grid, then the count
 * with search, language, stock and sort as one pill toolbar. Phones: the
 * genre tabs, then a sticky search row with a Filters button that opens a
 * bottom sheet of tap-able choices, and the active filters as removable chips.
 */
// A genre or language from the address: kept while the lists load (so a
// shared link filters at once), then only if it's one on show. Anything not
// shaped like a web address is dropped, so it never reaches the API.
function optionParam(value: string | null, onShow: { slug: string }[], loaded: boolean): string {
  if (!value || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) return '';
  if (!loaded) return value;
  return onShow.some((option) => option.slug === value) ? value : '';
}

export default function CatalogPage() {
  const { t, i18n } = useTranslation();
  // The filters live in the address (?q=&genre=&language=&stock=1&sort=), so
  // Back from a book returns to the same list: see useUrlFilters.
  const { params, update, search, setSearch, urlSearch, clearAll } = useUrlFilters();
  const bookOptions = useBookOptionNames(i18n.language);
  const genre = optionParam(params.get('genre'), bookOptions.genres, bookOptions.loaded);
  const language = optionParam(params.get('language'), bookOptions.languages, bookOptions.loaded);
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

  // The genre is always on show in the tab row, so the phone chips under the
  // search only carry what's tucked away in the Filters sheet.
  const activeFilters = [
    language && {
      key: 'language',
      label: bookOptions.languageName(language),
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
  const filtering = activeFilters.length > 0 || Boolean(genre) || urlSearch !== '';

  const searchBox = (pill = false) => (
    <SearchBox value={search} onChange={setSearch} placeholder={t('catalog.search')} pill={pill} />
  );

  // "Poetry · 12 books", or "All books" with no genre chosen.
  const countLine = (
    <ShelfCount
      name={genre ? bookOptions.genreName(genre) : t('catalog.filter.allBooks')}
      count={!loading && !error ? t('catalog.resultCount', { count: total }) : undefined}
    />
  );

  return (
    <PageFrame>
      <section className="mx-auto max-w-6xl">
        <ShelfTitle title={t('catalog.title')} intro={t('catalog.intro')} />

        <ShelfTabs
          label={t('catalog.genresLabel')}
          allLabel={t('catalog.filter.all')}
          backLabel={t('catalog.scrollBack')}
          forwardLabel={t('catalog.scrollForward')}
          options={bookOptions.genres.map((item) => ({ value: item.slug, label: item.name }))}
          value={genre}
          onChange={setGenre}
        />

        {/* Tablet and up: the count on the left, and search, language, stock
            and sort as one quiet toolbar on the right. On tablets there's no
            room for both, so the toolbar wraps under the count. */}
        <div className="hidden flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4 md:flex">
          <div>{countLine}</div>
          {/* Wraps onto a second line when the four controls don't fit (768 px,
              and wider in Urdu, whose labels are longer). */}
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-3">
            <div className="w-56 lg:w-60">{searchBox(true)}</div>
            <SelectControl
              value={language}
              aria-label={t('catalog.filter.language')}
              onChange={(event) => setLanguage(event.target.value)}
              className={cn(shelfPillClass(Boolean(language)), 'w-40 cursor-pointer ps-4')}
            >
              <option value="">{t('catalog.filter.allLanguages')}</option>
              {bookOptions.languages.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </SelectControl>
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
              aria-label={t('catalog.sort.label')}
              onChange={(event) => setSort(event.target.value as CatalogSort)}
              className={cn(shelfPillClass(), 'w-44 cursor-pointer ps-4')}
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
          search={searchBox()}
          activeFilters={activeFilters}
          filtersOpen={filtersOpen}
          onOpenFilters={() => setFiltersOpen(true)}
        />
        <div className="mb-4 md:hidden">{countLine}</div>

        {error && (
          <RetryMessage
            message={error}
            retrying={booksQuery.isFetching}
            onRetry={() => void booksQuery.refetch()}
          />
        )}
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
            {filtering && (
              <Button variant="outline" className="mt-6" onClick={clearAll}>
                {t('catalog.clearFilters')}
              </Button>
            )}
          </div>
        )}

        {/* The same width, columns and spacing as /keepsakes, so the two
            shelves read as twins: four across at most, with room to breathe. */}
        <ShelfGrid>
          {loading
            ? Array.from({ length: 8 }).map((_, index) => <CardSkeleton key={index} />)
            : books.map((book, index) => (
                <BookCard key={book._id} book={book} priority={index < FIRST_ROW_PRIORITY} />
              ))}
        </ShelfGrid>

        {!loading && !error && booksQuery.hasNextPage && (
          <div className="mt-12 flex flex-col items-center gap-3">
            <p className="text-sm opacity-70">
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
        onClearAll={() => update({ language: '', stock: '', sort: '' })}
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
          title={t('catalog.filter.language')}
          value={language}
          onChange={setLanguage}
          options={[
            { value: '', label: t('catalog.filter.allLanguages') },
            ...bookOptions.languages.map((item) => ({ value: item.slug, label: item.name })),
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
