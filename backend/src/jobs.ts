import './instrument.js';
import { randomUUID } from 'node:crypto';
import type { Context } from 'aws-lambda';
import * as Sentry from '@sentry/node';
import env from './config/env.js';
import { connectDatabase } from './config/db.js';
// Every model, so connecting builds every collection's indexes.
import './common/models/allModels.js';
import logger from './common/utils/logger.js';
import { reportError } from './common/alerts/alerts.js';
import { runWithRequestId } from './common/utils/requestContext.js';
import { drainBackgroundTasks } from './common/utils/backgroundTasks.js';
import { expireUnpaidOrders } from './modules/orders/order.service.js';
import { reconcileOnlinePayments } from './modules/payments/payment.reconcile.js';
import { sendCartReminders } from './modules/customers/cartReminder.service.js';
import { issuePasswordReset as issueAdminPasswordReset } from './modules/admin-auth/auth.service.js';
import { issuePasswordReset as issueCustomerPasswordReset } from './modules/customers/customer.service.js';
import { deliverMail } from './common/services/mail.service.js';
import { deleteDueImages } from './common/services/cover-image.service.js';
import type { JobEvent } from './modules/jobs/jobs.types.js';

// The Lambda for work outside a request: scheduled order expiry and cart
// reminders (EventBridge), and password resets and emails async-invoked by
// the API. Each job claims every record atomically before touching it, so a
// repeated or overlapping run never expires or emails twice.
export const runJob = async (event: JobEvent): Promise<number> => {
  switch (event.job) {
    case 'order-expiry':
      return expireUnpaidOrders();
    case 'image-cleanup':
      return deleteDueImages();
    case 'payment-reconcile':
      return (await reconcileOnlinePayments()).repaired;
    case 'cart-reminders':
      return sendCartReminders();
    case 'password-reset':
      // The email is never logged.
      if (event.audience === 'admin') await issueAdminPasswordReset(event.email);
      else await issueCustomerPasswordReset(event.email);
      return 0;
    case 'send-email':
      // A failure is reported to Sentry by deliverMail, without the address
      // or subject. No retry: a resend could reach the customer twice.
      await deliverMail(event.message);
      return 1;
    default:
      throw new Error(`Unknown job: ${JSON.stringify((event as { job?: unknown }).job)}`);
  }
};

export const handler = async (
  event: JobEvent,
  context?: Pick<Context, 'awsRequestId'>
): Promise<{ job: string; count: number }> =>
  runWithRequestId(context?.awsRequestId ?? randomUUID(), () => runHandler(event));

const runHandler = async (event: JobEvent): Promise<{ job: string; count: number }> => {
  try {
    await connectDatabase();
    const count = await runJob(event);
    if (count > 0) logger.info({ job: event.job, count }, 'Job finished');
    return { job: event.job, count };
  } catch (error) {
    // Email failures were reported where they happened.
    if (event.job !== 'send-email') reportError(error, 'Job failed', 'job', { job: event.job });
    throw error;
  } finally {
    await drainBackgroundTasks();
    if (env.sentryDsn) await Sentry.flush(2_000);
  }
};
