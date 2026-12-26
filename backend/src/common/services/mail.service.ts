import type { Transporter } from 'nodemailer';
import env from '../../config/env.js';
import logger from '../utils/logger.js';
import { reportError } from '../alerts/reportError.js';
import { queueEmail } from '../../modules/jobs/jobs.dispatch.js';
import { accountLinkEmail } from '../utils/accountEmail.js';

// SMTP is optional in dev/test — if it isn't configured we log the email
// instead of throwing, so local development and CI never need real
// credentials. Production deploys should set SMTP_* to actually deliver mail.
// nodemailer loads with the first email sent here: the API Lambda hands its
// emails to the jobs function, so its cold starts skip it.
let transporter: Promise<Transporter> | undefined;

// nodemailer waits 2 minutes to connect and 10 minutes on a silent socket by
// default. These keep a slow mail server inside the API's 29 seconds (an
// email sent from a request is also cut off by the background-task limit).
export const SMTP_TIMEOUTS = {
  connectionTimeout: 5_000,
  greetingTimeout: 5_000,
  socketTimeout: 10_000,
} as const;

const getTransporter = (): Promise<Transporter> | null =>
  env.smtp
    ? (transporter ??= import('nodemailer').then(({ default: nodemailer }) =>
        nodemailer.createTransport({
          host: env.smtp!.host,
          port: env.smtp!.port,
          secure: env.smtp!.port === 465,
          auth: env.smtp!.user ? { user: env.smtp!.user, pass: env.smtp!.password } : undefined,
          ...SMTP_TIMEOUTS,
        })
      ))
    : null;

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Extra headers, such as List-Unsubscribe. */
  headers?: Record<string, string>;
}

/**
 * Sends an email. On Lambda the jobs function does the sending (see
 * queueEmail), so the request answers without waiting on SMTP; anywhere else,
 * or if it can't be queued, it is sent from here.
 */
export const sendMail = async (message: MailMessage): Promise<void> => {
  if (await queueEmail(message)) return;
  await deliverMail(message);
};

/** Sends an email over SMTP now: the jobs function's half of sendMail. */
export const deliverMail = async (message: MailMessage): Promise<void> => {
  const smtp = getTransporter();
  if (!smtp) {
    // Neither the address nor the subject (it can carry a name): logs are
    // kept for weeks and read by more people than the customer.
    logger.warn('SMTP is not configured; skipping email');
    return;
  }
  try {
    await (await smtp).sendMail({ from: env.smtp!.from, ...message });
  } catch (error) {
    // Reported without the address or subject (a subject can carry a name).
    reportError(error, 'Failed to send email', 'email');
    throw error;
  }
};

export const adminPasswordResetEmail = (resetUrl: string) =>
  accountLinkEmail({
    subject: 'Reset your password — The Lantern Library',
    label: 'SHOP ADMIN',
    headline: 'Reset your password',
    detail: 'For the admin panel',
    intro: 'We received a request to reset your admin password.',
    buttonLabel: 'Choose a new password',
    url: resetUrl,
    notes: [
      'This link expires in 30 minutes.',
      'If you did not ask for this, you can ignore this email. Your password stays the same.',
    ],
  });

/**
 * Without SMTP the email can't go out. Only on a developer's own machine is
 * the link or code written to the log, so the flow can be tried by hand; a
 * deployed server (Lambda, or NODE_ENV=production) logs that it couldn't
 * send, never the secret itself, since logs are kept and read by others.
 */
export const logUnsentSecret = (
  what: string,
  details: { to: string; secret: string; kind: 'link' | 'code' }
): void => {
  if (env.nodeEnv !== 'production' && !env.isLambda) {
    logger.warn(
      { to: details.to, [details.kind]: details.secret },
      `SMTP is not configured; ${what}`
    );
    return;
  }
  logger.error(`SMTP is not configured; ${what} was not sent`);
};

export const sendPasswordResetEmail = async (to: string, resetUrl: string): Promise<void> => {
  const smtp = getTransporter();
  if (!smtp) {
    logUnsentSecret('admin password reset link', { to, secret: resetUrl, kind: 'link' });
    return;
  }

  await (await smtp).sendMail({ from: env.smtp!.from, to, ...adminPasswordResetEmail(resetUrl) });
};
