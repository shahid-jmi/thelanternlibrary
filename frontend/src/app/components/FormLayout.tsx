import type { FormEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/app/lib/cn';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';
import AutumnLeaf from '@/app/components/AutumnLeaf';

/**
 * Shared frame for the add/edit forms (admin pages, checkout, account), so
 * every form reads the same way: a title with a fallen Chinar leaf, one sheet
 * of paper per section, and a save bar that stays in reach. Fields, switches
 * and markers take their colour from the leaf too (--leaf in theme.css).
 */

/** One sheet of paper: the look of every form section and account card. */
export const SHEET =
  'rounded-lg border border-border bg-card shadow-[0_1px_2px_rgba(46,26,8,0.06),0_10px_26px_-8px_rgba(46,26,8,0.14)]';

export function AdminFormHeader({ title, intro }: { title: string; intro?: ReactNode }) {
  return (
    <header className="mb-6">
      <div className="flex items-center gap-3 sm:gap-4">
        <AutumnLeaf className="leaf-shadow h-12 w-12 -rotate-[24deg] sm:h-14 sm:w-14 rtl:rotate-[24deg]" />
        <h1 className="text-3xl leading-tight tracking-[0.02em] sm:text-4xl">{title}</h1>
      </div>
      {intro && <p className="mt-2 max-w-2xl text-sm leading-relaxed opacity-75">{intro}</p>}
      <div aria-hidden="true" className="leaf-rule mt-4" />
    </header>
  );
}

/** The form itself: a stack of section sheets, then the save bar. */
export function FormCard({
  onSubmit,
  children,
}: {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  return (
    <form
      // Long forms on phones: jump to the first mistake after a failed save.
      onSubmit={revealErrorsOnSubmit(onSubmit)}
      noValidate
      className="form-sheet flex flex-col gap-4 sm:gap-5"
    >
      {children}
    </form>
  );
}

/** A plain sheet, for content in a FormCard that isn't a titled section. */
export function FormPanel({ children }: { children: ReactNode }) {
  return <div className={cn(SHEET, 'p-4 sm:p-6')}>{children}</div>;
}

/**
 * One titled group of fields. Wide screens put the title in a margin
 * beside the fields; small screens (and `stacked`) put it on top.
 */
export function FormSection({
  id,
  title,
  description,
  children,
  single = false,
  stacked = false,
  className,
}: {
  /** Lets a jump link scroll here (Settings). */
  id?: string;
  title: string;
  description?: string;
  children: ReactNode;
  /** One column of fields (e.g. a photo picker) instead of two side by side. */
  single?: boolean;
  /** Title always above the fields, for forms in a narrow column (checkout). */
  stacked?: boolean;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        SHEET,
        'scroll-mt-[calc(var(--header-h,4rem)+5rem)] overflow-hidden lg:scroll-mt-[calc(var(--header-h,4rem)+8rem)]',
        !stacked && 'lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]'
      )}
    >
      <div className={cn('px-4 pt-3.5 sm:px-6 sm:pt-4', !stacked && 'lg:pe-0 lg:pt-6')}>
        <div className="flex items-center gap-3.5 lg:items-start">
          <AutumnLeaf className="form-section-leaf mt-0.5 h-6 w-6 self-start" />
          <div className="min-w-0">
            <h2 className="text-lg leading-snug">{title}</h2>
            {description && (
              <p className="mt-0.5 text-xs leading-relaxed opacity-75">{description}</p>
            )}
          </div>
        </div>
      </div>
      <div
        className={cn(
          'grid content-start gap-x-5 p-4 sm:p-6',
          !single && 'md:grid-cols-2',
          className
        )}
      >
        {children}
      </div>
    </section>
  );
}

/**
 * Save / cancel. A small floating bar, only as wide as its buttons, that
 * rides at the bottom-end of the form while the form is taller than the
 * screen, so saving never needs a scroll to the end and no empty strip runs
 * across the page. Once `dirty` is true the pill also says "Unsaved
 * changes". Its buttons keep the site's usual shape. Errors appear in a note
 * just above it.
 *
 * Children come Save first (phones and keyboards meet it first); wider
 * screens show it last, at the end. On phones the pill spans the width and
 * the buttons share it as large thumb targets. `align="start"` keeps the old
 * full-width bar for bars with their own layout (checkout, gift cards).
 */
export function FormActions({
  error,
  dirty = false,
  align = 'end',
  children,
}: {
  error?: string;
  dirty?: boolean;
  align?: 'start' | 'end';
  children: ReactNode;
}) {
  const { t } = useTranslation();

  if (align === 'start') {
    return (
      <div className="sticky bottom-0 z-10 rounded-lg border border-border bg-popover px-4 py-3 shadow-[0_-2px_10px_rgba(46,26,8,0.06),0_14px_30px_-10px_rgba(46,26,8,0.32)] sm:bottom-4 sm:px-6 sm:py-4">
        {error && (
          <p role="alert" className="mb-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-center gap-3 max-sm:[&>*]:h-11 max-sm:[&>*]:flex-1 sm:flex-wrap">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none sticky bottom-3 z-10 flex flex-col items-stretch gap-2 sm:bottom-5 sm:items-end">
      {error && (
        <p
          role="alert"
          className="pointer-events-auto max-w-md rounded-lg border border-destructive/30 bg-popover px-4 py-2.5 text-sm text-destructive shadow-[0_8px_20px_-8px_rgba(46,26,8,0.25)]"
        >
          {error}
        </p>
      )}
      <div
        className={cn(
          'pointer-events-auto flex items-center gap-3 rounded-lg border border-border bg-popover p-1.5 shadow-[0_2px_4px_rgba(46,26,8,0.06),0_16px_34px_-10px_rgba(46,26,8,0.38)]',
          dirty && 'sm:ps-5'
        )}
      >
        <p
          role="status"
          className={cn(
            'items-center gap-2 whitespace-nowrap text-sm text-ember',
            dirty ? 'hidden sm:flex' : 'hidden'
          )}
        >
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ember" />
          {dirty ? t('admin.unsaved.status') : ''}
        </p>
        <div className="flex flex-1 items-center gap-2 max-sm:[&>*]:h-11 max-sm:[&>*]:flex-1 sm:flex-row-reverse">
          {children}
        </div>
      </div>
    </div>
  );
}
