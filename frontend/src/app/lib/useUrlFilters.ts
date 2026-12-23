import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';

/**
 * A browse page's filters, kept in the address (?q=&genre=&stock=1&sort=…).
 * Back from an item returns to the same list, and a filtered list can be
 * shared. Changes replace the history entry instead of adding one, so one
 * Back still leaves the page.
 *
 * The search box updates as you type; the address (and so the query, which
 * should read `urlSearch`) follows once typing pauses. If the address changes
 * some other way (a link to the bare page), the box follows it.
 */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams();
  const options = { replace: true, preventScrollReset: true };

  /** Set or clear (empty string) several params at once. */
  const update = (changes: Record<string, string>) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, options);

  const urlSearch = params.get('q') ?? '';
  const [search, setSearch] = useState(urlSearch);
  const debouncedSearch = useDebouncedValue(search);
  const [seenUrlSearch, setSeenUrlSearch] = useState(urlSearch);
  if (urlSearch !== seenUrlSearch) {
    setSeenUrlSearch(urlSearch);
    if (urlSearch !== debouncedSearch.trim()) setSearch(urlSearch);
  }
  useEffect(() => {
    if (debouncedSearch.trim() !== urlSearch) update({ q: debouncedSearch.trim() });
    // Only the typed text should write the address; `update` is new each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const clearAll = () => {
    setSearch('');
    setParams(new URLSearchParams(), options);
  };

  return { params, update, search, setSearch, urlSearch, clearAll };
}

/** A param's value if it's one of `allowed`, else the fallback. */
export function pickParam<T extends string, F extends string = T>(
  value: string | null,
  allowed: readonly T[],
  fallback: F
): T | F {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}
