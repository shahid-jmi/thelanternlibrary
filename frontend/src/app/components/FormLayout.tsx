import type { FormEvent, ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { cn } from '@/app/lib/cn';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';

/**
 * Shared frame for the add/edit forms (admin pages, account), so every form reads the same
 * way: a back link and titled header, a card split into labelled sections,
 * and an action bar that stays in reach at the bottom of long forms.
 */

export type FormTone = 'ember' | 'lake' | 'gold' | 'ink';

const TONE_TILES: Record<FormTone, string> = {
  ember: 'bg-ember/10 text-ember',
  lake: 'bg-lake/12 text-lake',
  gold: 'bg-gold/15 text-accent',
  ink: 'bg-primary/10 text-primary',
};

export function AdminFormHeader({
  backTo,
  icon: Icon,
  tone,
  title,
  intro,
}: {
  backTo: string;
  icon: LucideIcon;
  /** Matches the dashboard sidebar group the section lives in. */
  tone: FormTone;
  title: string;
  intro?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <header className="mb-8">
      <Link
        to={backTo}
        className="mb-6 inline-flex items-center gap-2 text-sm opacity-70 transition hover:text-ember hover:opacity-100"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('admin.admins.backToDashboard')}
      </Link>
      <div className="flex items-center gap-4">
        <div
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-md',
            TONE_TILES[tone]
          )}
        >
          <Icon className="h-6 w-6" />
        </div>
        <h1 className="text-3xl leading-tight tracking-[0.02em]">{title}</h1>
      </div>
      {intro && <p className="mt-4 max-w-2xl text-sm italic opacity-70">{intro}</p>}
    </header>
  );
}

/** The form surface. Sections inside it are divided by hairlines. */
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
      className="divide-y divide-border/70 rounded-sm border border-border bg-card shadow-[0_1px_2px_rgba(46,26,8,0.05),0_10px_28px_rgba(46,26,8,0.07)]"
    >
      {children}
    </form>
  );
}

/**
 * One titled group of fields. Wide screens put the title in a left column
 * beside the fields; small screens stack it on top.
 */
export function FormSection({
  icon: Icon,
  title,
  description,
  children,
  single = false,
  stacked = false,
  className,
}: {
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
      className={cn(
        'grid gap-x-8 gap-y-4 p-4 sm:p-6',
        !stacked && 'lg:grid-cols-[14rem_minmax(0,1fr)]'
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ember" aria-hidden="true" />
        <div>
          <h2 className="text-base leading-snug">{title}</h2>
          {description && (
            <p className="mt-1 text-xs italic leading-relaxed opacity-60">{description}</p>
          )}
        </div>
      </div>
      <div className={cn('grid gap-x-4', !single && 'md:grid-cols-2', className)}>{children}</div>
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
    <div className="sticky bottom-0 z-10 rounded-b-sm bg-card px-4 py-3 shadow-[0_-6px_16px_-10px_rgba(46,26,8,0.25)] sm:px-6 sm:py-4 sm:shadow-none dark:bg-background">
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
