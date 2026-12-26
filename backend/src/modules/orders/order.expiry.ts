import logger from '../../common/utils/logger.js';
import { reportError } from '../../common/alerts/alerts.js';
import { expireUnpaidOrders } from './order.service.js';

const DEFAULT_INTERVAL_MS = 2 * 60 * 1000;

// Runs the payment-window expiry every couple of minutes inside the API
// process. Safe with more than one server running: each order is claimed with
// a guarded update. Returns a function that stops the job.
export const startOrderExpiryJob = (intervalMs = DEFAULT_INTERVAL_MS): (() => void) => {
  let running = false;

  const tick = async (): Promise<void> => {
    // A slow run (e.g. a large backlog) never overlaps the next one.
    if (running) return;
    running = true;
    try {
      const expired = await expireUnpaidOrders();
      if (expired > 0) logger.info({ expired }, 'Expired unpaid online orders');
    } catch (error) {
      reportError(error, 'Order expiry run failed', 'job');
    } finally {
      running = false;
    }
  };

  void tick();
  const timer = setInterval(() => void tick(), intervalMs);
  // Never keep the process alive just for this.
  timer.unref();
  return () => clearInterval(timer);
};
