import type { FormEvent, ReactNode } from 'react';
import { cn } from '@/app/lib/cn';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';
import AutumnLeaf from '@/app/components/AutumnLeaf';

/**
 * Shared frame for the add/edit forms (admin pages, checkout, account), so
 * every form reads the same way: a title with a fallen Chinar leaf, one sheet
 * of paper per section, and a save bar that stays in reach. Fields, switches
 * and markers take their colour from the leaf too (--leaf in theme.css).
 */

const SHEET =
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
              <p className="mt-0.5 text-[13px] leading-relaxed opacity-75">{description}</p>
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
 * Save / cancel row. Sticks to the bottom of the screen while the form is
 * taller than it, so saving never needs a scroll to the end. On phones the
 * buttons (Save first, then Cancel) share the width as large thumb targets.
 */
export function FormActions({ error, children }: { error?: string; children: ReactNode }) {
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
