import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from '@/app/lib/cn';
import Card from '@/app/components/ui/Card';

/**
 * Admin data-table shell: scroll container, quiet small-caps header, rows
 * that warm slightly on hover so the eye can follow a line across.
 *
 * Phones (below md): no sideways scrolling. The header row hides and every
 * row becomes a stacked card — the `primary` cell on top, then each `label`led
 * cell as a "Label … value" line, then the `actions` cell as a row of buttons.
 * Plain cells (expanded detail rows, empty states) simply run full width.
 */
export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <Card className="overflow-x-auto shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.05*var(--shadow-k))),0_8px_24px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k)))]">
      <table
        className={cn(
          'w-full text-left text-sm rtl:text-right md:min-w-[720px]',
          'max-md:block max-md:[&_tbody]:block max-md:[&_tr]:block max-md:[&_td:not([data-label])]:block',
          className
        )}
        {...props}
      />
    </Card>
  );
}

export function TableHead({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn(
        'border-b border-border bg-primary/[0.045] max-md:hidden dark:bg-primary/[0.06]',
        className
      )}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        'border-b border-border/60 transition-colors last:border-0 hover:bg-ember/[0.035] max-md:py-1',
        className
      )}
      {...props}
    />
  );
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        'px-4 py-3 text-[12px] font-normal uppercase tracking-[0.14em] opacity-65',
        className
      )}
      {...props}
    />
  );
}

export function Td({
  className,
  label,
  primary = false,
  actions = false,
  children,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement> & {
  /** The column's name, shown beside the value when the row stacks (phones). */
  label?: string;
  /** The row's main cell (title, order number…): the top of the stacked card. */
  primary?: boolean;
  /** The row's buttons: their own line at the bottom of the stacked card. */
  actions?: boolean;
}) {
  if (label) {
    return (
      <td
        data-label={label}
        className={cn(
          'px-4 py-3',
          'max-md:flex max-md:items-center max-md:justify-between max-md:gap-4 max-md:py-1.5',
          'max-md:before:shrink-0 max-md:before:text-[12px] max-md:before:uppercase max-md:before:tracking-[0.14em] max-md:before:opacity-60 max-md:before:content-[attr(data-label)]',
          className
        )}
        {...props}
      >
        {/* One wrapper so a multi-line value stays together on the right. */}
        <div className="max-md:min-w-0 max-md:text-end">{children}</div>
      </td>
    );
  }
  return (
    <td
      className={cn(
        'px-4 py-3',
        primary && 'max-md:pb-2 max-md:pt-3 max-md:text-sm',
        actions && 'max-md:pb-3 max-md:pt-2.5',
        className
      )}
      {...props}
    >
      {children}
    </td>
  );
}
