import type * as SentrySdk from '@sentry/react';
import type { ErrorEvent, EventHint } from '@sentry/react';

/**
 * Error reports from the browser, sent to Sentry only when VITE_SENTRY_DSN is
 * set at build time. Without it the SDK is never even downloaded.
 *
 * Personal data stays out: no user, cookies, headers or request bodies; no
 * query strings or #fragments in any URL (private order links and reset
 * links carry their token there); email addresses and gift card codes in
 * messages are masked. No session replay and no performance tracing.
 */

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
// A gift card code keeps only its last block, as the admin shows it.
const GIFT_CARD_CODE = /\bGIFT-[A-Z0-9]{4}-([A-Z0-9]{4})\b/gi;
const FILTERED = '[Filtered]';

/** Text with email addresses and whole gift card codes masked. */
export const scrubText = (text: string): string =>
  text.replace(EMAIL, FILTERED).replace(GIFT_CARD_CODE, 'GIFT-****-$1');

/** A URL without its query string or fragment. */
export const scrubUrl = (url: string): string => {
  const cut = url.search(/[?#]/);
  return scrubText(cut === -1 ? url : url.slice(0, cut));
};

type Breadcrumb = NonNullable<ErrorEvent['breadcrumbs']>[number];

const scrubBreadcrumb = (crumb: Breadcrumb): Breadcrumb | null => {
  // Console output can hold anything the page logged.
  if (crumb.category === 'console') return null;
  const data = crumb.data ? { ...crumb.data } : undefined;
  if (data) {
    for (const key of ['url', 'from', 'to']) {
      if (typeof data[key] === 'string') data[key] = scrubUrl(data[key] as string);
    }
  }
  return { ...crumb, ...(crumb.message ? { message: scrubText(crumb.message) } : {}), data };
};

/** What Sentry receives: the event with personal data taken out. */
export const scrubEvent = (event: ErrorEvent): ErrorEvent => {
  const scrubbed: ErrorEvent = { ...event };
  delete scrubbed.user;
  delete scrubbed.extra;
  if (scrubbed.message) scrubbed.message = scrubText(scrubbed.message);
  if (scrubbed.transaction) scrubbed.transaction = scrubUrl(scrubbed.transaction);
  if (scrubbed.request) {
    scrubbed.request = scrubbed.request.url ? { url: scrubUrl(scrubbed.request.url) } : {};
  }
  if (scrubbed.exception?.values) {
    scrubbed.exception = {
      ...scrubbed.exception,
      values: scrubbed.exception.values.map((value) => ({
        ...value,
        ...(value.value ? { value: scrubText(value.value) } : {}),
      })),
    };
  }
  if (scrubbed.breadcrumbs) {
    scrubbed.breadcrumbs = scrubbed.breadcrumbs
      .map(scrubBreadcrumb)
      .filter((crumb): crumb is Breadcrumb => crumb !== null);
  }
  return scrubbed;
};

type Sdk = typeof SentrySdk;
let sdk: Sdk | null = null;

/**
 * Starts error reporting if a DSN is given (by default VITE_SENTRY_DSN);
 * otherwise does nothing. Returns whether it started.
 */
export const startSentry = async (
  dsn: string | undefined = import.meta.env.VITE_SENTRY_DSN,
  load: () => Promise<Sdk> = () => import('@sentry/react')
): Promise<boolean> => {
  if (!dsn) return false;
  const Sentry = await load();
  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
    // Errors only.
    tracesSampleRate: 0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    beforeSend: (event: ErrorEvent, _hint: EventHint) => scrubEvent(event),
    beforeBreadcrumb: (crumb) => scrubBreadcrumb(crumb),
  });
  sdk = Sentry;
  return true;
};

/** Reports an error caught by the app (a no-op when Sentry is off). */
export const reportError = (error: unknown, componentStack?: string): void => {
  sdk?.captureException(error, componentStack ? { contexts: { react: { componentStack } } } : {});
};
