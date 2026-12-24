import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/app/lib/cn';
import ShelfArrow from '@/app/components/ShelfArrow';
import { useCarousel } from '@/app/pages/home/useCarousel';

// The pieces the two browse pages share (/catalog for books, /keepsakes for
// everything else), so they read as one shop: a centred title page, a row of
// underlined tabs, the "which shelf, how many" line, and pill-shaped toolbar
// controls.

/** A centred title page: the name, a hairline-and-diamond ornament, and one italic line. */
export function ShelfTitle({ title, intro }: { title: string; intro: string }) {
  return (
    <header className="mx-auto mb-5 max-w-2xl text-center sm:mb-7">
      <h1 className="text-4xl tracking-snug sm:text-6xl">{title}</h1>
      <div aria-hidden="true" className="mx-auto mt-3 flex max-w-[10rem] items-center gap-2">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70" />
        <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/70" />
      </div>
      <p className="mt-3 text-pretty text-lg italic leading-8 opacity-75 sm:text-xl">{intro}</p>
    </header>
  );
}

/**
 * Search, stock and sort share one shape on wider screens: the same height,
 * rounded ends and border, so the toolbar reads as one set.
 */
export const shelfPillClass = (selected = false) =>
  cn(
    'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ember/30',
    selected
      ? 'border-ember bg-ember/10 text-ember'
      : 'border-border bg-card hover:border-ember/50 hover:text-ember'
  );

// The same round arrows as the homepage "From the Shelf" row.
const ARROW_CLASS =
  'group flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--button-border)] transition hover:border-ember hover:text-ember disabled:pointer-events-none disabled:opacity-30 pointer-coarse:hidden';

// Words with an ember underline, like the "From the Shelf" tabs on the
// homepage: quieter than a wall of bordered pills.
const tabClass = (selected: boolean) =>
  cn(
    'shrink-0 border-b-2 py-2 text-sm transition focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ember/40',
    selected
      ? 'border-ember text-ember'
      : 'border-transparent opacity-65 hover:text-ember hover:opacity-100'
  );

/**
 * The shelves as one row of tabs, "All" first: centred when it fits. When it
 * doesn't, it scrolls sideways, the clipped edge fades out, and mouse users
 * get arrows (touch screens just swipe). As buttons they filter in place
 * (tapping the chosen one again goes back to "All"); with hrefFor each tab is
 * a link to its own page.
 */
export function ShelfTabs({
  label,
  allLabel,
  backLabel,
  forwardLabel,
  options,
  value,
  onChange,
  hrefFor,
}: {
  /** Names the group for screen readers, e.g. "Categories". */
  label: string;
  allLabel: string;
  backLabel: string;
  forwardLabel: string;
  options: { value: string; label: string }[];
  /** The chosen option, or '' for All. */
  value: string;
  /** Filters in place (buttons). Not needed when the tabs are links. */
  onChange?: (value: string) => void;
  /** Each tab is its own page: links, marked with aria-current, that Cmd-click
      and screen readers treat as navigation. */
  hrefFor?: (value: string) => string;
}) {
  const tabs = useCarousel(options.length);
  // Fade whichever end has more tabs hidden past it.
  const fadeMask = `linear-gradient(to right, ${tabs.atStart ? '#000' : 'transparent'}, #000 2.5rem, #000 calc(100% - 2.5rem), ${tabs.atEnd ? '#000' : 'transparent'})`;

  // Keep the chosen tab in view: on phones the row is wider than the screen,
  // and a tab near the end would otherwise open scrolled out of sight.
  const rowRef = tabs.ref;
  useEffect(() => {
    const row = rowRef.current;
    const chosen = row?.querySelector<HTMLElement>('[data-selected="true"]');
    if (!row || !chosen || !value) return;
    const frame = requestAnimationFrame(() => {
      const rowBox = row.getBoundingClientRect();
      const tabBox = chosen.getBoundingClientRect();
      row.scrollBy({ left: tabBox.left - rowBox.left - (rowBox.width - tabBox.width) / 2 });
    });
    return () => cancelAnimationFrame(frame);
  }, [rowRef, value, options.length]);

  const tab = (optionValue: string, text: string) => {
    const selected = optionValue === value;
    if (hrefFor) {
      return (
        <Link
          key={optionValue || 'all'}
          to={hrefFor(optionValue)}
          aria-current={selected ? 'page' : undefined}
          data-selected={selected}
          className={tabClass(selected)}
        >
          {text}
        </Link>
      );
    }
    return (
      <button
        key={optionValue || 'all'}
        type="button"
        aria-pressed={selected}
        data-selected={selected}
        // Tapping the chosen tab again goes back to "All".
        onClick={() => onChange?.(selected ? '' : optionValue)}
        className={tabClass(selected)}
      >
        {text}
      </button>
    );
  };

  return (
    <div className="mb-4 flex items-center gap-3 border-b border-border/70 md:mb-0">
      {tabs.overflowing && (
        <button
          type="button"
          onClick={() => tabs.scrollBy(-1)}
          disabled={tabs.atStart}
          aria-label={backLabel}
          className={ARROW_CLASS}
        >
          <ShelfArrow direction="back" />
        </button>
      )}
      <div
        ref={tabs.ref}
        role={hrefFor ? 'navigation' : 'group'}
        aria-label={label}
        className="no-scrollbar -mx-4 min-w-0 flex-1 overflow-x-auto px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0"
        style={tabs.overflowing ? { maskImage: fadeMask, WebkitMaskImage: fadeMask } : undefined}
      >
        <div className="mx-auto flex w-max gap-6 md:gap-7">
          {tab('', allLabel)}
          {options.map((option) => tab(option.value, option.label))}
        </div>
      </div>
      {tabs.overflowing && (
        <button
          type="button"
          onClick={() => tabs.scrollBy(1)}
          disabled={tabs.atEnd}
          aria-label={forwardLabel}
          className={ARROW_CLASS}
        >
          <ShelfArrow direction="forward" />
        </button>
      )}
    </div>
  );
}

/**
 * Names the shelf you're on and how much is on it ("Poetry · 12 books"). The
 * tab above says what the things are; this says where you are.
 */
export function ShelfCount({ name, count }: { name?: string; count?: ReactNode }) {
  if (!name && !count) return null;
  return (
    <p className="flex items-baseline gap-2" aria-live="polite">
      {name && <span className="text-xl">{name}</span>}
      {name && count && (
        <span aria-hidden="true" className="opacity-40">
          ·
        </span>
      )}
      {count && <span className="text-sm opacity-70">{count}</span>}
    </p>
  );
}
