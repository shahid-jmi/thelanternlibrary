import { useEffect } from 'react';
import { useLocation } from 'react-router';

// The last list a shopper browsed (Books, Keepsakes or one category), with
// its filters, so "Continue shopping" and the back links on book and product
// pages return there instead of always to the plain book catalogue.

const STORAGE_KEY = 'lantern.lastShelf';
const DEFAULT_SHELF = '/catalog';

const isShelf = (pathname: string) =>
  pathname === '/catalog' || pathname === '/keepsakes' || pathname.startsWith('/category/');

/** Shell: remember each list page as it's visited. */
export function useTrackLastShelf() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    if (!isShelf(pathname)) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, `${pathname}${search}`);
    } catch {
      // Storage blocked: links fall back to the catalogue.
    }
  }, [pathname, search]);
}

/** The address of the last list browsed, or the book catalogue. */
export function lastShelf(): string {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    return stored && isShelf(stored.split('?')[0]) ? stored : DEFAULT_SHELF;
  } catch {
    return DEFAULT_SHELF;
  }
}

/**
 * The last list browsed, if it was this one (same path, any filters), so a
 * back link can keep the shopper's search and sort. Otherwise `fallback`.
 */
export function shelfOr(fallback: string): string {
  const last = lastShelf();
  return last.split('?')[0] === fallback ? last : fallback;
}
