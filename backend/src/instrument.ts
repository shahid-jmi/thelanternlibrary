import * as Sentry from '@sentry/node';
import env from './config/env.js';
import { scrubSentryEvent } from './common/sentry/scrub.js';

// Must be imported before anything else in server.ts so Sentry can hook
// into modules as they load. No-op unless SENTRY_DSN is configured.
if (env.sentryDsn) {
  Sentry.init({
    dsn: env.sentryDsn,
    environment: env.nodeEnv,
    tracesSampleRate: 0.1,
    // Sentry 11 collects users, cookies, headers, query strings and bodies
    // unless told not to. None of it is needed to fix an error, and much of
    // it is secret or personal; scrubSentryEvent is the second line.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    beforeSend: (event) => scrubSentryEvent(event),
    beforeSendTransaction: (event) => scrubSentryEvent(event),
    beforeBreadcrumb: (crumb) => scrubSentryEvent({ breadcrumbs: [crumb] }).breadcrumbs![0]!,
  });
}

export const sentryEnabled = Boolean(env.sentryDsn);
