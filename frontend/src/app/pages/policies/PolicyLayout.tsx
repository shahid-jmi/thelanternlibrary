import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { cn } from '@/app/lib/cn';
import PageFrame from '@/app/components/PageFrame';
import ChinarLeaf from '@/app/components/ChinarLeaf';
import { BotanicalCorner } from '@/app/components/Botanicals';
import PolicyNav from './PolicyNav';

export type ContentsEntry = { id: string; heading: string };

const EYEBROW = 'text-sm text-accent [font-variant-caps:all-small-caps] tracking-caps';

/**
 * The four policy pages and the contact page, set like a shop handbook. On
 * wide screens a sidebar stays in view beside the page: the five pages, then
 * (on the long policies) the open page's sections, marking the one being
 * read. On phones the pages become a row of pills above the title.
 * Every page shares this frame, so switching between them never moves it.
 */
export default function PolicyLayout({
  title,
  meta,
  contents,
  children,
}: {
  title: string;
  meta?: ReactNode;
  /** The page's sections, listed in the sidebar on wide screens. */
  contents?: ContentsEntry[];
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    // overflow-x-clip: the leaf drifts past the screen's edge; without this
    // it made every policy page wider than a phone (562 px at 360), so the
    // page panned sideways. clip, unlike hidden, keeps the sidebar sticky.
    <div className="overflow-x-clip">
      <PageFrame>
        <div className="relative isolate mx-auto max-w-6xl lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-14 xl:gap-20">
          {/* The Chinar leaf watermark, as on the homepage and About page,
            drifting off the page's edge beside the sheet. */}
          <ChinarLeaf className="pointer-events-none absolute -end-[170px] top-[120px] -z-10 w-[420px] -rotate-[16deg] text-gold opacity-20 lg:-end-[240px] lg:top-[60px] lg:w-[680px] lg:opacity-30 rtl:rotate-[16deg]" />
          <aside className="mb-8 lg:sticky lg:top-[calc(var(--header-h,8rem)+2rem)] lg:mb-0 lg:max-h-[calc(100vh-var(--header-h,8rem)-4rem)] lg:self-start lg:overflow-y-auto lg:pt-3">
            <p className={cn(EYEBROW, 'mb-3 hidden lg:block')}>{t('policies.navLabel')}</p>
            <PolicyNav />
            {contents && contents.length > 0 && <SidebarContents entries={contents} />}
          </aside>

          <div className="min-w-0 max-w-3xl">
            <header className="mb-10">
              <h1 className="text-balance text-4xl tracking-snug sm:text-5xl">{title}</h1>
              {meta && <p className="mt-3 text-sm opacity-65">{meta}</p>}
              <Rule />
            </header>
            {children}
          </div>
        </div>
      </PageFrame>
    </div>
  );
}

/**
 * A sheet of the shop's paper, holding the body of every policy page and the
 * contact page, so they read as pages of one handbook.
 */
export function PaperSheet({
  className,
  stacked = false,
  ...props
}: ComponentProps<'div'> & {
  /** Show the edges of two more sheets under this one, like a short pile of pages. */
  stacked?: boolean;
}) {
  const sheet = (
    <div
      {...props}
      className={cn(
        'relative rounded-sm border border-border bg-card px-7 py-9 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_14px_32px_-8px_rgb(var(--shadow-ink)/calc(0.14*var(--shadow-k)))] sm:px-10 sm:py-12 lg:px-14',
        className
      )}
    />
  );
  if (!stacked) return sheet;
  // The sheets underneath show only below the top one, never behind it: in
  // dark mode the paper is see-through, and their outlines would show.
  return (
    <div className="relative mb-3">
      {sheet}
      <PrintedFrame />
      {/* Paper aged at its edges, as an old page darkens from the outside in. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-sm shadow-[inset_0_0_90px_rgba(184,134,43,0.12)]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-1.5 top-full h-1.5 rounded-b-sm border border-t-0 border-border bg-card shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k)))]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-3.5 top-full mt-1.5 h-1.5 rounded-b-sm border border-t-0 border-border/80 bg-card shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k)))]"
      />
    </div>
  );
}

/**
 * The frame of the login forms and the Chai Khana invitation: a hairline
 * rule set in from the paper's edge, with botanical sprigs in its four corners.
 */
function PrintedFrame() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-2.5 border border-accent/50 lg:inset-3"
    >
      <BotanicalCorner className="absolute -left-2 -top-2 h-20 w-20 rotate-90 text-accent opacity-35" />
      <BotanicalCorner
        flip
        className="absolute -right-2 -top-2 h-20 w-20 -rotate-90 text-accent opacity-35"
      />
      <BotanicalCorner
        flip
        className="absolute -bottom-2 -left-2 h-20 w-20 rotate-90 text-accent opacity-35"
      />
      <BotanicalCorner className="absolute -bottom-2 -right-2 h-20 w-20 -rotate-90 text-accent opacity-35" />
    </span>
  );
}

/**
 * A note taped to the top of a sheet, tilted a little, as if pinned there by
 * hand: the policy's key facts, read before the full text.
 */
export function TapedNote({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-1 -rotate-[0.6deg] sm:mx-2">
      <span
        aria-hidden="true"
        className="absolute -top-3 left-1/2 z-10 h-6 w-20 -translate-x-1/2 -rotate-3 bg-accent/30"
      />
      {children}
    </div>
  );
}

/** A diamond, then a gold hairline fading out: the site's ornament, under each title. */
function Rule() {
  return (
    <div aria-hidden="true" className="mt-6 flex items-center gap-2">
      <span className="h-2 w-2 rotate-45 border border-gold/80" />
      <span className="h-px flex-1 bg-gradient-to-r from-gold/70 to-transparent rtl:bg-gradient-to-l" />
    </div>
  );
}

/** The open page's sections, with the one in view marked. The text is English, so the list is too. */
function SidebarContents({ entries }: { entries: ContentsEntry[] }) {
  const { t } = useTranslation();
  const active = useActiveSection(entries.map((entry) => entry.id));
  return (
    <nav aria-label={t('policies.onThisPage')} className="mt-10 hidden lg:block">
      <p className={cn(EYEBROW, 'mb-3')}>{t('policies.onThisPage')}</p>
      <ol lang="en" dir="ltr" className="space-y-0.5 text-sm">
        {entries.map((entry) => (
          <li key={entry.id}>
            <Link
              to={{ hash: entry.id }}
              aria-current={active === entry.id ? 'location' : undefined}
              className={cn(
                'flex items-center gap-2 py-1 transition hover:text-ember focus-visible:-outline-offset-2',
                active === entry.id ? 'text-ember' : 'opacity-65 hover:opacity-100'
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'h-1.5 w-1.5 shrink-0 rotate-45 border transition',
                  active === entry.id ? 'border-ember bg-ember' : 'border-current opacity-40'
                )}
              />
              {entry.heading}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The section nearest the top of the screen, as the reader scrolls. */
function useActiveSection(ids: string[]): string | undefined {
  const [active, setActive] = useState<string>();
  const key = ids.join('|');

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = key
      .split('|')
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (records) => {
        for (const record of records) {
          if (record.isIntersecting) visible.add(record.target.id);
          else visible.delete(record.target.id);
        }
        // The first section (in page order) inside the band near the top.
        const first = elements.find((el) => visible.has(el.id));
        if (first) setActive(first.id);
      },
      // A band from just under the sticky site header to a third of the way down.
      { rootMargin: `-${headerHeight() + 16}px 0px -66% 0px` }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [key]);

  return active;
}

/** The sticky site header's height, which the Shell publishes as --header-h. */
function headerHeight(): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue('--header-h');
  return Number.parseFloat(value) || 128;
}
