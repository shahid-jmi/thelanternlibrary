import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Search, SlidersHorizontal, X } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import BottomSheet from '@/app/components/BottomSheet';
import { Button } from '@/app/components/ui';

// Search and filter pieces shared by the browse pages (the book catalogue and
// the keepsake category pages). Tablet and up show the search beside
// dropdowns; phones get a sticky search row with a Filters button, the active
// filters as removable chips, and a bottom sheet of tap-able choices.

/** A filter that is switched on, shown as a chip that removes it. */
export interface ActiveFilter {
  key: string;
  label: string;
  clear: () => void;
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  pill = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Rounded and a little shorter, to sit in a row of pill controls. */
  pill?: boolean;
}) {
  return (
    <label className="relative block">
      <span className="sr-only">{placeholder}</span>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50"
      />
      <input
        type="search"
        enterKeyHint="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cn(
          'w-full min-w-0 border border-border px-9 text-sm max-sm:text-[16px] outline-none transition focus:border-ember focus:ring-2 focus:ring-ember/25 md:min-w-48',
          pill
            ? 'h-10 rounded-full bg-card hover:border-ember/50'
            : 'h-11 rounded-sm bg-input-background'
        )}
      />
    </label>
  );
}

/**
 * Phones: the search box and a Filters button, sticky under the site header,
 * with the active filters as chips underneath.
 */
export function MobileFilterBar({
  search,
  activeFilters,
  filtersOpen,
  onOpenFilters,
}: {
  search: ReactNode;
  activeFilters: ActiveFilter[];
  filtersOpen: boolean;
  onOpenFilters: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="sticky top-[var(--header-h,4rem)] z-20 -mx-4 mb-5 border-b border-border/60 bg-background/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 md:hidden">
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">{search}</div>
        <button
          type="button"
          onClick={onOpenFilters}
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
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ember px-1 text-[12px] leading-none text-ember-foreground">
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
  );
}

/**
 * Phones: the filters as a bottom sheet. Choices apply as they're tapped; the
 * main button shows the live result and just closes the sheet.
 */
export function FilterSheet({
  open,
  onClose,
  canClear,
  onClearAll,
  resultLabel,
  children,
}: {
  open: boolean;
  onClose: () => void;
  canClear: boolean;
  onClearAll: () => void;
  /** e.g. "Show 12 books". */
  resultLabel: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t('catalog.filtersTitle')}
      closeLabel={t('catalog.closeFilters')}
      className="md:hidden"
      footer={
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-12"
            disabled={!canClear}
            onClick={onClearAll}
          >
            {t('catalog.clearAll')}
          </Button>
          <Button variant="ember" type="button" className="h-12 flex-1" onClick={onClose}>
            {resultLabel}
          </Button>
        </div>
      }
    >
      {children}
    </BottomSheet>
  );
}

/** One filter in the sheet: single-choice chips (the first is usually "All"). */
export function ChoiceGroup({
  title,
  value,
  onChange,
  options,
}: {
  title: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <fieldset className="border-b border-border/70 py-4 last:border-b-0">
      <legend className="float-start mb-3 w-full text-xs uppercase tracking-[0.16em] opacity-70">
        {title}
      </legend>
      <div className="clear-both flex flex-wrap gap-2">
        {options.map((choice) => {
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
