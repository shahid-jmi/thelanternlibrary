import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Search, SlidersHorizontal, X } from 'lucide-react';
import { BOOK_GENRES, BOOK_LANGUAGES } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useBooks } from '@/app/queries/books';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import { cn } from '@/app/lib/cn';
import BookCard from '@/app/components/BookCard';
import CardSkeleton from '@/app/components/CardSkeleton';
import StatusMessage from '@/app/components/StatusMessage';
import PageFrame from '@/app/components/PageFrame';
import LanternMark from '@/app/components/LanternMark';
import BottomSheet from '@/app/components/BottomSheet';
import { FilterSelect } from '@/app/components/FormControls';
import { Button, Eyebrow } from '@/app/components/ui';
import { SelectControl, fieldClass } from '@/app/components/FormField';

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
  const [filtersOpen, setFiltersOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search);

  const booksQuery = useBooks({
    lang: i18n.language,
    search: debouncedSearch,
    genre,
    language,
    available,
  });

  const books = booksQuery.data ?? [];
  const loading = booksQuery.isPending;
  const error = booksQuery.isError ? getErrorMessage(booksQuery.error) : '';

  const availabilityLabel = (value: string) =>
    value === 'true' ? t('admin.dashboard.available') : t('admin.dashboard.unavailable');

  // What's applied, as chips (phones) — each knows how to remove itself.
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
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  const clearAll = () => {
    setGenre('');
    setLanguage('');
    setAvailable('');
    setSearch('');
  };

  const searchBox = (
    <label className="relative block">
      <span className="sr-only">{t('catalog.search')}</span>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50"
      />
      <input
        type="search"
        enterKeyHint="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t('catalog.search')}
        className="h-11 w-full min-w-48 rounded-sm border border-border bg-input-background px-9 text-sm outline-none transition focus:border-ember focus:ring-2 focus:ring-ember/25"
      />
    </label>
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
                {t('catalog.resultCount', { count: books.length })}
              </p>
            )}
          </div>

          {/* Tablet and up: search and the three dropdowns. */}
          <div className="hidden gap-3 md:grid md:grid-cols-2 lg:grid-cols-4">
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
          </div>
        </div>

        {/* Phones: search + Filters, kept in reach under the header. */}
        <div className="sticky top-[var(--header-h,4rem)] z-20 -mx-4 mb-5 border-b border-border/60 bg-background/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 md:hidden">
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">{searchBox}</div>
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={filtersOpen}
              className={cn(
                'relative inline-flex h-11 shrink-0 items-center gap-2 rounded-sm border px-3.5 text-sm transition',
                activeFilters.length
                  ? 'border-ember bg-ember/10 text-ember'
                  : 'border-border bg-card hover:bg-secondary'
              )}
            >
              <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
              {t('catalog.filters')}
              {activeFilters.length > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ember px-1 text-[11px] leading-none text-ember-foreground">
                  {activeFilters.length}
                </span>
              )}
            </button>
          </div>
          {activeFilters.length > 0 && (
            <div className="no-scrollbar -mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4">
              {activeFilters.map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={filter.clear}
                  aria-label={t('catalog.removeFilter', { label: filter.label })}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-ember/40 bg-card px-3 text-xs text-ember transition hover:bg-ember/10"
                >
                  {filter.label}
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          )}
        </div>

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
      </section>

      <BottomSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={t('catalog.filtersTitle')}
        closeLabel={t('catalog.closeFilters')}
        className="md:hidden"
        footer={
          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-12"
              disabled={activeFilters.length === 0}
              onClick={() => {
                setGenre('');
                setLanguage('');
                setAvailable('');
              }}
            >
              {t('catalog.clearAll')}
            </Button>
            {/* Filters apply as they're tapped; this just closes the sheet. */}
            <Button type="button" className="h-12 flex-1" onClick={() => setFiltersOpen(false)}>
              {loading
                ? t('catalog.showBooksLoading')
                : t('catalog.showBooks', { count: books.length })}
            </Button>
          </div>
        }
      >
        <ChoiceGroup
          title={t('catalog.filter.genre')}
          allLabel={t('catalog.filter.allGenres')}
          value={genre}
          onChange={setGenre}
          options={BOOK_GENRES.map((item) => ({ value: item, label: t(`genre.${item}`) }))}
        />
        <ChoiceGroup
          title={t('catalog.filter.language')}
          allLabel={t('catalog.filter.allLanguages')}
          value={language}
          onChange={setLanguage}
          options={BOOK_LANGUAGES.map((item) => ({
            value: item,
            label: t(`bookLanguage.${item}`),
          }))}
        />
        <ChoiceGroup
          title={t('catalog.filter.availability')}
          allLabel={t('catalog.filter.allAvailability')}
          value={available}
          onChange={setAvailable}
          options={AVAILABILITY.map((item) => ({ value: item, label: availabilityLabel(item) }))}
        />
      </BottomSheet>
    </PageFrame>
  );
}

/** One filter in the sheet: "All" plus each option, as single-choice chips. */
function ChoiceGroup({
  title,
  allLabel,
  value,
  onChange,
  options,
}: {
  title: string;
  allLabel: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  const choices = [{ value: '', label: allLabel }, ...options];
  return (
    <fieldset className="border-b border-border/70 py-4 last:border-b-0">
      <legend className="float-start mb-3 w-full text-xs uppercase tracking-[0.16em] opacity-60">
        {title}
      </legend>
      <div className="clear-both flex flex-wrap gap-2">
        {choices.map((choice) => {
          const selected = value === choice.value;
          return (
            <button
              key={choice.value || 'all'}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(choice.value)}
              className={cn(
                'inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm transition',
                selected
                  ? 'border-ember bg-ember/10 text-ember'
                  : 'border-border bg-card hover:bg-secondary'
              )}
            >
              {selected && <Check aria-hidden="true" className="h-3.5 w-3.5" />}
              {choice.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
