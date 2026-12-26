import * as Sentry from '@sentry/node';
import env from '../../config/env.js';
import logger from '../utils/logger.js';

// Kept apart from alerts.ts so the mail service can use it without importing
// the mail service back.

/**
 * Sends a failure to Sentry (when SENTRY_DSN is set) and logs it. `area` groups
 * it there ("email", "webhook", "payment", "job"); `context` carries ids only,
 * never names, addresses or codes (Sentry's scrubber is the second line).
 * Never throws.
 */
export const reportError = (
  error: unknown,
  message: string,
  area: 'email' | 'webhook' | 'payment' | 'job',
  context: Record<string, string | number | null | undefined> = {}
): void => {
  logger.error({ err: error, ...context }, message);
  if (!env.sentryDsn) return;
  try {
    Sentry.withScope((scope) => {
      scope.setTag('area', area);
      scope.setContext('details', { message, ...context });
      Sentry.captureException(error instanceof Error ? error : new Error(message));
    });
  } catch {
    // Reporting must never break the caller.
  }
};
