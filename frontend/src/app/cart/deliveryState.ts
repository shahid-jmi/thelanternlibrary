import { useCallback, useSyncExternalStore } from 'react';
import { INDIAN_STATES } from '@/app/api/types';

// The Indian state a shopper picked in the cart to see delivery costs. Kept
// in localStorage and shared by the drawer, the cart page and checkout, so
// checkout starts with it filled in.
const STORAGE_KEY = 'lantern-delivery-state';
const listeners = new Set<() => void>();

function read(): string {
  try {
    const value = localStorage.getItem(STORAGE_KEY) ?? '';
    return (INDIAN_STATES as readonly string[]).includes(value) ? value : '';
  } catch {
    return '';
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setDeliveryState(state: string) {
  try {
    if (state) localStorage.setItem(STORAGE_KEY, state);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode: the picker still works for this page view.
  }
  listeners.forEach((listener) => listener());
}

/** The picked state ('' for none) and a setter that remembers it. */
export function useDeliveryState(): [string, (state: string) => void] {
  const state = useSyncExternalStore(subscribe, read, () => '');
  const set = useCallback((value: string) => setDeliveryState(value), []);
  return [state, set];
}
