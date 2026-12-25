import { getCustomerToken } from '@/app/auth/customerStorage';

// What was typed at checkout, kept for this tab (back from the cart, a
// reload) until the order is placed. It holds a name, phone, email and
// address, so it belongs to whoever typed it: a draft from one account is
// never shown to the next person in the tab, another account or a guest.
export const CHECKOUT_DRAFT_KEY = 'checkout-draft';

/** Who is shopping: a short fingerprint of the sign-in, '' for a guest. */
function currentOwner(): string {
  const token = getCustomerToken();
  if (!token) return '';
  // FNV-1a: enough to tell sign-ins apart without keeping the token twice.
  let hash = 0x811c9dc5;
  for (let i = 0; i < token.length; i++) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/**
 * The draft, if it is this shopper's. A guest's draft carries on if they sign
 * in partway (the same person, mid-checkout); an account's draft is dropped
 * for anyone else.
 */
export function readCheckoutDraft<T extends object>(): Partial<T> | null {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_DRAFT_KEY);
    if (!raw) return null;
    const { owner = '', ...draft } = JSON.parse(raw) as Partial<T> & { owner?: string };
    if (owner && owner !== currentOwner()) {
      clearCheckoutDraft();
      return null;
    }
    return draft as Partial<T>;
  } catch {
    return null;
  }
}

export function writeCheckoutDraft(draft: object): void {
  try {
    sessionStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify({ ...draft, owner: currentOwner() }));
  } catch {
    // Storage full or blocked (private mode): the form still works.
  }
}

export function clearCheckoutDraft(): void {
  try {
    sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}
