import type { Transporter } from 'nodemailer';
import env from '../../config/env.js';
import logger from '../utils/logger.js';
import { queueEmail } from '../../modules/jobs/jobs.dispatch.js';
import { accountLinkEmail } from '../utils/accountEmail.js';

// SMTP is optional in dev/test — if it isn't configured we log the email
// instead of throwing, so local development and CI never need real
// credentials. Production deploys should set SMTP_* to actually deliver mail.
// nodemailer loads with the first email sent here: the API Lambda hands its
// emails to the jobs function, so its cold starts skip it.
let transporter: Promise<Transporter> | undefined;
const getTransporter = (): Promise<Transporter> | null =>
  env.smtp
    ? (transporter ??= import('nodemailer').then(({ default: nodemailer }) =>
        nodemailer.createTransport({
          host: env.smtp!.host,
          port: env.smtp!.port,
          secure: env.smtp!.port === 465,
          auth: env.smtp!.user ? { user: env.smtp!.user, pass: env.smtp!.password } : undefined,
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
    logger.warn(
      { to: message.to, subject: message.subject },
      'SMTP is not configured; skipping email'
    );
    return;
  }
  await (await smtp).sendMail({ from: env.smtp!.from, ...message });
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

export const sendPasswordResetEmail = async (to: string, resetUrl: string): Promise<void> => {
  const smtp = getTransporter();
  if (!smtp) {
    logger.warn(
      { to, resetUrl },
      'SMTP is not configured; logging the password reset link instead of emailing it'
    );
    return;
  }

  await (await smtp).sendMail({ from: env.smtp!.from, to, ...adminPasswordResetEmail(resetUrl) });
};
