export function formatPrice(price: number): string {
  // INR is conventionally shown as whole rupees, not with cents-style decimals.
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(price)}`;
}

// Gatherings happen in Srinagar, so dates are always shown in Indian time,
// whatever the visitor's own time zone.
const EVENT_TIME_ZONE = 'Asia/Kolkata';

export function formatEventDate(iso: string, lang: string): string {
  return new Intl.DateTimeFormat(lang === 'ur' ? 'ur-IN' : 'en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: EVENT_TIME_ZONE,
  }).format(new Date(iso));
}

/** ISO timestamp → the "YYYY-MM-DDTHH:mm" a datetime-local input expects (local time). */
export function toDateTimeLocal(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/** "A", "A and B", "A, B and C" — Intl.ListFormat is newer than our ES2020 target. */
export function joinWithAnd(items: readonly string[], and: string): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;
}
