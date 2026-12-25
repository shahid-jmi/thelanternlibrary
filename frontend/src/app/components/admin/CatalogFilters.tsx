import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/app/lib/cn';
import { SelectControl, fieldClass } from '@/app/components/FormField';
import SearchField from '@/app/components/admin/SearchField';

/** The quick filters shared by the Books and Products tables. */
export const CATALOG_STATUSES = ['all', 'available', 'unavailable', 'featured'] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

export function matchesStatus(
  item: { isAvailable: boolean; isFeatured: boolean },
  status: CatalogStatus
) {
  if (status === 'available') return item.isAvailable;
  if (status === 'unavailable') return !item.isAvailable;
  if (status === 'featured') return item.isFeatured;
  return true;
}

const STATUS_LABEL_KEYS: Record<CatalogStatus, string> = {
  all: 'admin.filter.all',
  available: 'admin.dashboard.available',
  unavailable: 'admin.dashboard.unavailable',
  featured: 'admin.dashboard.featured',
};

/**
 * Search, an optional select (genre / category), the status chips and the
 * "8 books" / "3 of 8" count, above a catalogue table. `actions` are the
 * page's buttons (Import, Add new), kept on the right.
 */
export function CatalogToolbar({
  search,
  onSearch,
  searchPlaceholder,
  select,
  status,
  onStatus,
  shown,
  total,
  countKey,
  actions,
}: {
  search: string;
  onSearch: (value: string) => void;
  searchPlaceholder: string;
  select?: {
    value: string;
    onChange: (value: string) => void;
    allLabel: string;
    label: string;
    options: { value: string; label: string }[];
  };
  status: CatalogStatus;
  onStatus: (value: CatalogStatus) => void;
  shown: number;
  total: number;
  /** Plural key for the total, e.g. admin.dashboard.countBooks ("8 books"). */
  countKey: string;
  actions: ReactNode;
}) {
  const { t } = useTranslation();
  const filtering = shown !== total;
  return (
    <div className="mb-6 flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchField value={search} onChange={onSearch} placeholder={searchPlaceholder} wide />
          {select && (
            <SelectControl
              value={select.value}
              onChange={(event) => select.onChange(event.target.value)}
              aria-label={select.label}
              className={`h-11 cursor-pointer sm:!text-sm ${fieldClass(false)}`}
            >
              <option value="">{select.allLabel}</option>
              {select.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </SelectControl>
          )}
        </div>
        <div className="flex gap-2">{actions}</div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div
          className="no-scrollbar flex gap-2 overflow-x-auto"
          role="group"
          aria-label={t('admin.filter.label')}
        >
          {CATALOG_STATUSES.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={status === item}
              onClick={() => onStatus(item)}
              className={cn(
                'h-[44px] shrink-0 rounded-sm border px-3 text-sm transition sm:h-8',
                status === item
                  ? 'border-ember bg-ember/10 text-ember'
                  : 'border-border hover:bg-secondary'
              )}
            >
              {t(STATUS_LABEL_KEYS[item])}
            </button>
          ))}
        </div>
        <p className="text-sm tabular-nums opacity-65" aria-live="polite">
          {filtering
            ? t('admin.dashboard.countOf', { shown, total })
            : t(countKey, { count: total })}
        </p>
      </div>
    </div>
  );
}
