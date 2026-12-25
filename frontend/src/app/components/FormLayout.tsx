import { createContext, useContext, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/app/lib/cn';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import SprigFrame from '@/app/components/SprigFrame';

/**
 * Shared frame for the add/edit forms (admin pages, checkout, account), so
 * every form reads the same way: a title with a fallen Chinar leaf, one sheet
 * of paper per section, and a save bar that stays in reach. Fields, switches
 * and markers take their colour from the leaf too (--leaf in theme.css).
 */

/** One sheet of paper: the look of every form section and account card. */
export const SHEET =
  'rounded-lg border border-border bg-card shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_10px_26px_-8px_rgb(var(--shadow-ink)/calc(0.14*var(--shadow-k)))]';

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

/**
 * True inside a paper form (checkout, gift cards): one framed sheet for the
 * whole form instead of a sheet per section, sections numbered I, II, III
 * with an ornament between them, and the submit button standing on its own
 * at the end. Admin forms keep their sheets.
 */
const PaperForm = createContext(false);

/** The small diamond ornament between a paper form's sections. */
function SectionOrnament() {
  return (
    <div
      aria-hidden="true"
      className="order-ornament mb-8 flex items-center justify-center gap-2.5 sm:mb-10"
    >
      <span className="h-px w-12 bg-gradient-to-l from-gold/60 to-transparent" />
      <span className="h-1 w-1 rotate-45 bg-gold/80" />
      <span className="h-2 w-2 rotate-45 border border-gold/80 bg-gold/20" />
      <span className="h-1 w-1 rotate-45 bg-gold/80" />
      <span className="h-px w-12 bg-gradient-to-r from-gold/60 to-transparent" />
    </div>
  );
}

/** The form itself: a stack of section sheets, then the save bar. `paper`: see PaperForm. */
export function FormCard({
  onSubmit,
  paper = false,
  children,
}: {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  paper?: boolean;
  children: ReactNode;
}) {
  if (paper) {
    return (
      <form
        onSubmit={revealErrorsOnSubmit(onSubmit)}
        noValidate
        className="form-sheet relative bg-card p-2.5 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_14px_32px_-10px_rgb(var(--shadow-ink)/calc(0.18*var(--shadow-k)))] lg:p-3"
      >
        <SprigFrame />
        <div className="order-sheet relative flex flex-col gap-10 px-5 py-9 sm:gap-12 sm:px-10 sm:py-12">
          <PaperForm.Provider value>{children}</PaperForm.Provider>
        </div>
      </form>
    );
  }
  return (
    <form
      // Long forms on phones: jump to the first mistake after a failed save.
      onSubmit={revealErrorsOnSubmit(onSubmit)}
      noValidate
      className="form-sheet order-sheet flex flex-col gap-4 sm:gap-5"
    >
      {children}
    </form>
  );
}

/** A plain sheet, for content in a FormCard that isn't a titled section. */
export function FormPanel({ children }: { children: ReactNode }) {
  const paper = useContext(PaperForm);
  return <div className={paper ? undefined : cn(SHEET, 'p-4 sm:p-6')}>{children}</div>;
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
  const paper = useContext(PaperForm);
  if (paper) {
    return (
      <section
        id={id}
        className="order-section scroll-mt-[calc(var(--header-h,4rem)+5rem)] lg:scroll-mt-[calc(var(--header-h,4rem)+8rem)]"
      >
        <SectionOrnament />
        <p
          aria-hidden="true"
          className="order-numeral text-sm text-accent tracking-caps [font-variant-caps:all-small-caps]"
        />
        <h2 className="mt-0.5 text-2xl leading-snug">{title}</h2>
        {description && <p className="mt-1 text-sm leading-relaxed opacity-75">{description}</p>}
        <div
          className={cn('mt-5 grid content-start gap-x-5', !single && 'md:grid-cols-2', className)}
        >
          {children}
        </div>
      </section>
    );
  }
  return (
    <section
      id={id}
      className={cn(
        SHEET,
        'order-section scroll-mt-[calc(var(--header-h,4rem)+5rem)] overflow-hidden lg:scroll-mt-[calc(var(--header-h,4rem)+8rem)]',
        !stacked && 'lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]'
      )}
    >
      <div className={cn('px-4 pt-3.5 sm:px-6 sm:pt-4', !stacked && 'lg:pe-0 lg:pt-6')}>
        {/* Numbered I, II, III (a counter on the form, see index.css), as on
            the checkout's paper form; the page title keeps the leaf. */}
        <div className="flex items-baseline gap-3">
          <span
            aria-hidden="true"
            className="order-numeral min-w-5 shrink-0 text-sm text-accent tracking-caps [font-variant-caps:all-small-caps]"
          />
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
          // Less paper under the last row: each field already keeps a line
          // free under it for its message.
          'grid content-start gap-x-5 px-4 pb-1.5 pt-4 sm:px-6 sm:pb-2.5 sm:pt-5',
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
 * Save / cancel, on a solid strip across the form's width that stays at the
 * bottom of the screen while the form is taller than it, so saving never
 * needs a scroll to the end and the strip never floats over a field. Once
 * `dirty` is true it also says "Unsaved changes". Errors appear on the strip
 * above the buttons.
 *
 * Children come Save first (phones and keyboards meet it first); wider
 * screens show it last, at the end. On phones the buttons share the width
 * as large thumb targets. `align="start"` keeps the old full-width bar for
 * bars with their own layout; paper forms (checkout, gift cards) have their
 * own ending, see PaperForm.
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

  const paper = useContext(PaperForm);
  if (paper) {
    // The end of the paper form: the button on its own, the small print
    // centred under it. No bar or box round it on wider screens; on phones
    // it sticks to the bottom of the screen on a strip of the sheet's paper,
    // so paying never needs a scroll to the end, and lets go there.
    return (
      <div className="sticky bottom-0 z-10 -mx-5 border-t border-border/60 bg-card-solid px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_20px_-12px_rgb(var(--shadow-ink)/calc(0.3*var(--shadow-k)))] sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-10 sm:shadow-none">
        {error && (
          <p role="alert" className="mb-4 text-center text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-col items-center gap-3 text-center">{children}</div>
      </div>
    );
  }

  if (align === 'start') {
    return (
      <div className="sticky bottom-0 z-10 rounded-lg border border-border bg-popover px-4 py-3 shadow-[0_-2px_10px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_14px_30px_-10px_rgb(var(--shadow-ink)/calc(0.32*var(--shadow-k)))] sm:bottom-4 sm:px-6 sm:py-4">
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

  // A solid strip across the form's width at the bottom of the screen, so
  // it never floats over a field: the unsaved note (and any error) at its
  // start, the buttons at its end. It lets go at the end of the form.
  return (
    <div className="sticky bottom-0 z-10 rounded-t-lg border border-b-0 border-border bg-popover px-3 py-2.5 shadow-[0_-2px_10px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_-14px_30px_-14px_rgb(var(--shadow-ink)/calc(0.28*var(--shadow-k)))] sm:px-5 sm:py-3">
      {error && (
        <p role="alert" className="mb-2.5 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3">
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
        <div className="flex flex-1 items-center gap-2 max-sm:[&>*]:h-11 max-sm:[&>*]:flex-1 sm:flex-row-reverse sm:justify-start">
          {children}
        </div>
      </div>
    </div>
  );
}
