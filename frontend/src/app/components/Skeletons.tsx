import { useTranslation } from 'react-i18next';
import { cn } from '@/app/lib/cn';
import { Td } from '@/app/components/ui/Table';

// Placeholders shown while a page or list loads, each shaped like what will
// replace it, so nothing jumps when the real content arrives. They use the
// grid skeletons' `shimmer` (CardSkeleton); with "reduce motion" on it
// holds still. Each one is announced once to screen readers as loading.

/** One grey bar of the skeleton. */
export function Bar({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('shimmer rounded-sm', className)} />;
}

/** The "loading" announcement every skeleton carries, for screen readers. */
function Loading({ label }: { label?: string }) {
  const { t } = useTranslation();
  return <span className="sr-only">{label ?? t('common.loading')}</span>;
}

/**
 * A page whose data hasn't arrived yet: a heading and a few lines of text,
 * inside the page frame's own width and padding. `tall` holds a full screen,
 * for pages that are always longer than one (so the footer starts below).
 * Not for the route-level fallback, which can't know what page is coming:
 * a page shorter than the skeleton would pull the footer up as it arrives.
 */
export function PageSkeleton({
  label,
  compact = false,
  tall = false,
}: {
  label?: string;
  compact?: boolean;
  tall?: boolean;
}) {
  return (
    <div
      role="status"
      className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${compact ? 'py-16' : 'py-10'} ${tall ? 'min-h-screen' : ''}`}
    >
      <Loading label={label} />
      <Bar className="h-9 w-2/3 max-w-md sm:h-11" />
      <Bar className="mt-4 h-4 w-full max-w-2xl" />
      <Bar className="mt-2 h-4 w-5/6 max-w-xl" />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Bar key={index} className="h-40" />
        ))}
      </div>
    </div>
  );
}

/**
 * A book or product page: breadcrumbs, the photo on its mat beside (on
 * phones, above) the name, rating, price and buttons. `aspect` and
 * `columns` are the page's own, so the photo lands where it will stay.
 */
export function DetailSkeleton({
  label,
  aspect,
  columns,
}: {
  label: string;
  /** The gallery's aspect class, e.g. aspect-[4/5]. */
  aspect: string;
  /** The section's lg grid columns class. */
  columns: string;
}) {
  return (
    <div role="status" className="mx-auto min-h-screen max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Loading label={label} />
      <Bar className="mb-6 h-4 w-48" />
      <section className={cn('grid gap-8 lg:items-start lg:gap-12', columns)}>
        <div className="mx-auto w-full sm:max-w-md lg:max-w-none">
          <Bar className={cn('w-full', aspect)} />
        </div>
        <div className="flex flex-col items-center lg:items-start lg:py-2">
          <Bar className="h-9 w-3/4 sm:h-10 lg:h-12" />
          <Bar className="mt-3 h-4 w-32" />
          <Bar className="mt-4 h-7 w-28 lg:mt-5 lg:h-8" />
          <div className="mt-6 hidden gap-3 lg:flex">
            <Bar className="h-11 w-44" />
            <Bar className="h-11 w-11" />
          </div>
          <div className="mt-8 w-full max-w-2xl space-y-2">
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-2/3" />
          </div>
        </div>
      </section>
    </div>
  );
}

/** The account's order list: the ledger sheet with a few order rows. */
export function OrderListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div
      role="status"
      className="relative bg-card p-2 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_14px_32px_-10px_rgb(var(--shadow-ink)/calc(0.18*var(--shadow-k)))] sm:p-2.5"
    >
      <Loading />
      <ul className="px-3 py-2 sm:px-5">
        {Array.from({ length: rows }).map((_, index) => (
          <li
            key={index}
            className="flex items-center gap-4 border-b border-dotted border-border px-1 py-4 last:border-0"
          >
            <Bar className="h-14 w-10 shrink-0" />
            <div className="min-w-0 flex-1 space-y-2">
              <Bar className="h-4 w-32" />
              <Bar className="h-3 w-2/3" />
            </div>
            <Bar className="h-5 w-16 shrink-0" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One order's page: back link, number and status, its items, the totals. */
export function OrderDetailSkeleton() {
  return (
    <div role="status" className="mx-auto min-h-screen max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <Loading />
      <Bar className="h-4 w-32" />
      <div className="mt-6 flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Bar className="h-8 w-48" />
          <Bar className="h-4 w-32" />
        </div>
        <Bar className="h-7 w-24" />
      </div>
      <div className="mt-8 space-y-4 rounded-sm border border-border bg-card p-5">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4">
            <Bar className="h-16 w-12 shrink-0" />
            <div className="flex-1 space-y-2">
              <Bar className="h-4 w-1/2" />
              <Bar className="h-3 w-24" />
            </div>
            <Bar className="h-4 w-16" />
          </div>
        ))}
        <div className="space-y-2 border-t border-border/60 pt-4">
          <Bar className="ms-auto h-4 w-40" />
          <Bar className="ms-auto h-5 w-32" />
        </div>
      </div>
    </div>
  );
}

/** The reviews section's first line, at the height of its usual one-line form. */
export function ReviewsSkeleton() {
  return (
    <div role="status" className="mt-10 border-t border-border pt-6">
      <Loading />
      <Bar className="h-4 w-full max-w-md" />
    </div>
  );
}

/** Rows for an admin table's body while it loads, under its real header. */
export function TableSkeletonRows({ columns, rows = 5 }: { columns: number; rows?: number }) {
  const { t } = useTranslation();
  return (
    <>
      {Array.from({ length: rows }).map((_, row) => (
        <tr
          key={row}
          aria-hidden={row > 0 || undefined}
          className="border-b border-border/60 last:border-0 max-md:block max-md:py-1"
        >
          {Array.from({ length: columns }).map((_, column) => (
            <Td key={column} className="max-md:block">
              {row === 0 && column === 0 && <span className="sr-only">{t('common.loading')}</span>}
              <Bar
                className={cn('h-4', column === 0 ? 'w-40 max-w-full' : 'w-20', 'max-md:w-2/3')}
              />
            </Td>
          ))}
        </tr>
      ))}
    </>
  );
}

/** Cards for an admin card list (coupons, gatherings…) while it loads. */
export function CardListSkeleton({
  className,
  cardClassName = 'h-40',
  count = 3,
  label,
}: {
  /** The list's own grid classes, so the cards sit where the real ones will. */
  className: string;
  cardClassName?: string;
  count?: number;
  label?: string;
}) {
  return (
    <div role="status" className={className}>
      <Loading label={label} />
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} aria-hidden="true" className="rounded-sm border border-border bg-card p-5">
          <Bar className="h-5 w-1/2" />
          <Bar className="mt-3 h-4 w-3/4" />
          <Bar className={cn('mt-4 w-full', cardClassName)} />
        </div>
      ))}
    </div>
  );
}

/** A block of an admin page (a form, a report) while it loads. */
export function BlockSkeleton({ label, rows = 4 }: { label?: string; rows?: number }) {
  return (
    <div role="status" className="space-y-4">
      <Loading label={label} />
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} aria-hidden="true" className="rounded-sm border border-border bg-card p-5">
          <Bar className="h-5 w-40" />
          <Bar className="mt-3 h-10 w-full" />
        </div>
      ))}
    </div>
  );
}
