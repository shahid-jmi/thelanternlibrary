/**
 * A link the browser may open: parsed with the browser's own URL parser,
 * http or https only, with a host. Same rule as the API
 * (backend/src/common/validation/httpUrl.ts). React 18 still renders a
 * javascript: href and runs it on click, so every link that comes from data
 * goes through this before it reaches an <a>.
 */
export function isHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value === '' || value.trim() !== value) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname !== '';
  } catch {
    return false;
  }
}

/** The address if it is safe to link to, otherwise null (render no link). */
export function httpUrlOrNull(value: unknown): string | null {
  return isHttpUrl(value) ? value : null;
}
