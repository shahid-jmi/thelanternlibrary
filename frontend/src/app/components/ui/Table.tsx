import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from '@/app/lib/cn';
import Card from '@/app/components/ui/Card';

/**
 * Admin data-table shell: scroll container, quiet small-caps header, rows
 * that warm slightly on hover so the eye can follow a line across.
 */
export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <Card className="overflow-x-auto shadow-[0_1px_2px_rgba(46,26,8,0.05),0_8px_24px_rgba(46,26,8,0.06)]">
      <table
        className={cn('w-full min-w-[720px] text-left text-sm rtl:text-right', className)}
        {...props}
      />
    </Card>
  );
}

export function TableHead({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn('border-b border-border bg-primary/[0.045] dark:bg-primary/[0.06]', className)}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        'border-b border-border/60 transition-colors last:border-0 hover:bg-ember/[0.035]',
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
        'px-4 py-3 text-[11px] font-normal uppercase tracking-[0.14em] opacity-65',
        className
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('px-4 py-3', className)} {...props} />;
}
