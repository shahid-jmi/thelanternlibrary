import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { startIntervalJob } from '../../common/utils/intervalJob.js';
import { startOrderExpiryJob } from '../orders/order.expiry.js';
import { sendCartReminders } from '../customers/cartReminder.service.js';

// Abandoned-cart emails are checked every half hour (only sent when switched
// on in the admin settings).
const CART_REMINDER_INTERVAL_MS = 30 * 60 * 1000;

const defaultStarters = [
  () => startOrderExpiryJob(),
  () =>
    startIntervalJob('Sent cart reminders', () => sendCartReminders(), CART_REMINDER_INTERVAL_MS),
];

/**
 * Starts the timers Render runs inside the API process, unless
 * IN_PROCESS_JOBS=false (e.g. while the Lambda jobs function does the same
 * work). Overlap is safe either way: every record is claimed atomically before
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
