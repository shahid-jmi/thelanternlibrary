import type { FormEvent, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';
import ChinarLeaf from '@/app/components/ChinarLeaf';

/**
 * Shared frame for the add/edit forms (admin pages, checkout, account), so
 * every form reads the same way: a coloured title banner, one sheet of paper
 * per section with a tinted heading, and a save bar that stays in reach.
 *
 * Sections take turns through the brand colours (`--tone`, set by position in
 * index.css under .form-sheet); headings, focused fields and switches inside
 * them pick that colour up, so places in a long form are easy to tell apart.
 */

export type FormTone = 'ember' | 'lake' | 'gold' | 'ink';

// Always deep, in both themes, so the banner's cream text stays readable.
const BANNERS: Record<FormTone, string> = {
  ember: 'from-[#7a2418] to-[#4f150d]',
  lake: 'from-[#2f5d62] to-[#1b3b40]',
  gold: 'from-[#7d5c12] to-[#503a0a]',
  ink: 'from-[#4a3018] to-[#2b1909]',
};

const SHEET =
  'rounded-lg border border-border bg-card shadow-[0_1px_2px_rgba(46,26,8,0.06),0_10px_26px_-8px_rgba(46,26,8,0.14)]';

export function AdminFormHeader({
  icon: Icon,
  tone,
  title,
  intro,
}: {
  icon: LucideIcon;
  /** Matches the dashboard sidebar group the section lives in. */
  tone: FormTone;
  title: string;
  intro?: ReactNode;
}) {
  return (
    <header
      className={cn(
        'relative isolate mb-5 overflow-hidden rounded-lg bg-gradient-to-br px-5 py-5 text-[#fbf3e4] shadow-[0_14px_30px_-16px_rgba(46,26,8,0.6)] sm:px-8 sm:py-7',
        BANNERS[tone]
      )}
    >
      <ChinarLeaf className="pointer-events-none absolute -end-10 -top-16 -z-10 w-72 -rotate-[16deg] opacity-25 rtl:rotate-[16deg]" />
      <div className="flex items-center gap-4 sm:gap-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#fbf3e4]/35 bg-[#fbf3e4]/10 sm:h-14 sm:w-14">
          <Icon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight tracking-[0.02em] sm:text-3xl">{title}</h1>
          {intro && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed opacity-85">{intro}</p>}
        </div>
      </div>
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
 * One titled group of fields. Wide screens put the title in a tinted margin
 * beside the fields; small screens (and `stacked`) put it in a band on top.
 */
export function FormSection({
  id,
  icon: Icon,
  title,
  description,
  children,
  single = false,
  stacked = false,
  className,
}: {
  /** Lets a jump link scroll here (Settings). */
  id?: string;
  icon: LucideIcon;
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
      <div
        className={cn(
          'form-section-head relative isolate overflow-hidden border-b px-4 py-3.5 sm:px-6 sm:py-4',
          !stacked && 'lg:border-b-0 lg:border-e lg:py-6'
        )}
      >
        <Icon
          aria-hidden="true"
          strokeWidth={0.75}
          className={cn(
            'pointer-events-none absolute end-3 top-1/2 -z-10 h-24 w-24 -translate-y-1/2 text-[var(--tone)] opacity-15',
            !stacked && 'lg:-bottom-6 lg:-end-5 lg:top-auto lg:h-32 lg:w-32 lg:translate-y-0'
          )}
        />
        <div className="flex items-center gap-3.5 lg:items-start">
          <span className="form-section-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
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
