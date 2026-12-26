/**
 * One random Idempotency-Key per checkout attempt. The server uses it to turn
 * a repeated request (a retry after a lost connection, a refresh, a double
 * tap) into the same order instead of a second one.
 *
 * The key is kept in this tab's sessionStorage with a fingerprint of what is
 * being ordered: the same details reuse the key (even after a refresh); a
 * change to the cart or the details starts a new one; success clears it.
 */
export type CheckoutKind = 'order' | 'gift-card';

const storageKey = (kind: CheckoutKind) => `lantern-checkout-key:${kind}`;

// Object keys in a fixed order, so the same details always match.
const stable = (value: unknown): string =>
  JSON.stringify(value, (_key, inner: unknown) =>
    inner && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(
          Object.entries(inner as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))
        )
      : inner
  );

const randomKey = (): string => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
};

const read = (kind: CheckoutKind): { key: string; fingerprint: string } | null => {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey(kind)) ?? 'null') as {
      key?: unknown;
      fingerprint?: unknown;
    } | null;
    return typeof stored?.key === 'string' && typeof stored.fingerprint === 'string'
      ? { key: stored.key, fingerprint: stored.fingerprint }
      : null;
  } catch {
    return null;
  }
};

/** The key for these details: the saved one if nothing changed, else a new one. */
export function checkoutKeyFor(kind: CheckoutKind, details: unknown): string {
  const fingerprint = stable(details);
  const saved = read(kind);
  if (saved?.fingerprint === fingerprint) return saved.key;
  const key = randomKey();
  try {
    sessionStorage.setItem(storageKey(kind), JSON.stringify({ key, fingerprint }));
  } catch {
    // Private mode without storage: the key still protects this one request.
  }
  return key;
}

/** After success (or a key the server refused): the next checkout gets a new key. */
export function clearCheckoutKey(kind: CheckoutKind): void {
  try {
    sessionStorage.removeItem(storageKey(kind));
  } catch {
    // Nothing saved.
  }
}

/** True for the server's "this key was used for a different order" answer. */
export const isKeyReused = (error: unknown): boolean =>
  (error as { response?: { data?: { code?: string } } })?.response?.data?.code ===
  'IDEMPOTENCY_KEY_REUSED';
