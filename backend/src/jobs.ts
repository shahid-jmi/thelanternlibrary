import './instrument.js';
import * as Sentry from '@sentry/node';
import env from './config/env.js';
import { connectDatabase } from './config/db.js';
// Every model, so connecting builds every collection's indexes.
import './common/models/allModels.js';
import logger from './common/utils/logger.js';
import { drainBackgroundTasks } from './common/utils/backgroundTasks.js';
import { expireUnpaidOrders } from './modules/orders/order.service.js';
import { sendCartReminders } from './modules/customers/cartReminder.service.js';
import { issuePasswordReset as issueAdminPasswordReset } from './modules/admin-auth/auth.service.js';
import { issuePasswordReset as issueCustomerPasswordReset } from './modules/customers/customer.service.js';
import { deliverMail } from './common/services/mail.service.js';
import type { JobEvent } from './modules/jobs/jobs.types.js';

// The Lambda for work outside a request: scheduled order expiry and cart
// reminders (EventBridge), and password resets and emails async-invoked by
// the API. Each job claims every record atomically before touching it, so a
// repeated or overlapping run never expires or emails twice.
export const runJob = async (event: JobEvent): Promise<number> => {
  switch (event.job) {
    case 'order-expiry':
      return expireUnpaidOrders();
    case 'cart-reminders':
      return sendCartReminders();
    case 'password-reset':
      // The email is never logged.
      if (event.audience === 'admin') await issueAdminPasswordReset(event.email);
      else await issueCustomerPasswordReset(event.email);
      return 0;
    case 'send-email':
      try {
        await deliverMail(event.message);
      } catch (error) {
        // Nothing about the email is logged (its subject can carry a name).
        // No retry: a resend could reach the customer twice.
        logger.error({ err: error }, 'Failed to send email');
        throw error;
      }
      return 1;
    default:
      throw new Error(`Unknown job: ${JSON.stringify((event as { job?: unknown }).job)}`);
  }
};

export const handler = async (event: JobEvent): Promise<{ job: string; count: number }> => {
  await connectDatabase();
  try {
    const count = await runJob(event);
    if (count > 0) logger.info({ job: event.job, count }, 'Job finished');
    return { job: event.job, count };
  } finally {
    await drainBackgroundTasks();
    if (env.sentryDsn) await Sentry.flush(2_000);
  }
};
