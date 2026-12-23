import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react';
import { cn } from '@/app/lib/cn';

type Scope = 'books' | 'keepsakes';

const SCOPE_PATH: Record<Scope, string> = { books: '/catalog', keepsakes: '/keepsakes' };

/** Keepsake pages search keepsakes first; everywhere else, books. */
const defaultScope = (pathname: string): Scope =>
  pathname === '/keepsakes' || pathname.startsWith('/category/') || pathname.startsWith('/product/')
    ? 'keepsakes'
    : 'books';

/**
 * The header's search: an icon that opens a search row under the nav, so a
 * shopper after one title can search from any page. It hands the words to
 * the Books or Keepsakes list (?q=), which do the searching and filtering.
 */
export function useSiteSearch() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  // Close on navigation (including the search itself).
  useEffect(() => setOpen(false), [pathname]);
  return { open, setOpen };
}

export function SiteSearchButton({
  open,
  onToggle,
  panelId,
}: {
  open: boolean;
  onToggle: () => void;
  panelId: string;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={open ? t('search.close') : t('search.open')}
      aria-expanded={open}
      aria-controls={panelId}
      className={cn(
        'tap-44 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border transition hover:bg-secondary sm:h-9 sm:w-9',
        open ? 'border-ember' : 'border-border'
      )}
    >
      {open ? (
        <X className="h-4 w-4 text-[var(--icon-color)]" />
      ) : (
        <Search className="h-4 w-4 text-[var(--icon-color)]" />
      )}
    </button>
  );
}

export function SiteSearchPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const scope = defaultScope(pathname);
  const other: Scope = scope === 'books' ? 'keepsakes' : 'books';

  // Focus once, when the row opens; Escape closes it.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const go = (target: Scope) => {
    const words = query.trim();
    navigate(words ? `${SCOPE_PATH[target]}?q=${encodeURIComponent(words)}` : SCOPE_PATH[target]);
    onClose();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    go(scope);
  };

  return (
    <div id={id} className="border-t border-border/80 bg-background/95 px-3 py-3 sm:px-6 lg:px-8">
      <form
        role="search"
        aria-labelledby={labelId}
        onSubmit={submit}
        className="mx-auto flex max-w-3xl flex-wrap items-center gap-2"
      >
        <span id={labelId} className="sr-only">
          {t('search.label')}
        </span>
        <label className="relative min-w-0 flex-1 basis-60">
          <span className="sr-only">{t('search.label')}</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50"
          />
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('search.placeholder')}
            className="h-11 w-full rounded-sm border border-border bg-input-background px-9 text-sm max-sm:text-[16px] outline-none transition focus:border-ember focus:ring-2 focus:ring-ember/25"
          />
        </label>
        <div className="flex gap-2 max-sm:w-full">
          <button
            type="submit"
            className="h-11 flex-1 rounded-sm bg-ember px-4 text-sm text-ember-foreground transition hover:brightness-110"
          >
            {t(`search.in.${scope}`)}
          </button>
          <button
            type="button"
            onClick={() => go(other)}
            className="h-11 flex-1 rounded-sm border border-[var(--button-border)] px-4 text-sm transition hover:border-ember hover:text-ember"
          >
            {t(`search.in.${other}`)}
          </button>
        </div>
      </form>
    </div>
  );
}
