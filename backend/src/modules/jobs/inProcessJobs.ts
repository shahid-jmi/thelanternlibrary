import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { startIntervalJob } from '../../common/utils/intervalJob.js';
import { startOrderExpiryJob } from '../orders/order.expiry.js';
import { sendCartReminders } from '../customers/cartReminder.service.js';
import { reconcileOnlinePayments } from '../payments/payment.reconcile.js';
import { deleteDueImages } from '../../common/services/cover-image.service.js';

// Abandoned-cart emails are checked every half hour (only sent when switched
// on in the admin settings).
const CART_REMINDER_INTERVAL_MS = 30 * 60 * 1000;
// Razorpay payments missing from the database are looked for every 15 minutes.
const PAYMENT_RECONCILE_INTERVAL_MS = 15 * 60 * 1000;
// Photos replaced or removed over 30 days ago are deleted from R2 daily.
const IMAGE_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

const defaultStarters = [
  () => startOrderExpiryJob(),
  () =>
    startIntervalJob(
      'Payment check repaired payments',
      async () => (await reconcileOnlinePayments()).repaired,
      PAYMENT_RECONCILE_INTERVAL_MS
    ),
  () =>
    startIntervalJob('Deleted old R2 photos', () => deleteDueImages(), IMAGE_CLEANUP_INTERVAL_MS),
  () =>
    startIntervalJob('Sent cart reminders', () => sendCartReminders(), CART_REMINDER_INTERVAL_MS),
];

/**
 * Starts the job timers inside the API process (server.ts, used for local
 * dev), unless IN_PROCESS_JOBS=false. On Lambda, jobs.ts does this work. Overlap is safe either way: every record is claimed atomically before
 * it's touched. Returns a function that stops whatever was started.
 */
export const startInProcessJobs = (
  enabled: boolean = env.inProcessJobs,
  starters: Array<() => () => void> = defaultStarters
): (() => void) => {
  if (!enabled) {
    logger.info('In-process jobs are off (IN_PROCESS_JOBS=false)');
    return () => undefined;
  }
  const stops = starters.map((start) => start());
  return () => stops.forEach((stop) => stop());
};
