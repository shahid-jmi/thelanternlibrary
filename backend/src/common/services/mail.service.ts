import type { Transporter } from 'nodemailer';
import env from '../../config/env.js';
import logger from '../utils/logger.js';
import { queueEmail } from '../../modules/jobs/jobs.dispatch.js';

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

export const sendPasswordResetEmail = async (to: string, resetUrl: string): Promise<void> => {
  const smtp = getTransporter();
  if (!smtp) {
    logger.warn(
      { to, resetUrl },
      'SMTP is not configured; logging the password reset link instead of emailing it'
    );
    return;
  }

  await (
    await smtp
  ).sendMail({
    from: env.smtp!.from,
    to,
    subject: 'Reset your password — The Lantern Library',
    text: `We received a request to reset your admin password. This link expires in 30 minutes:\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `<p>We received a request to reset your admin password. This link expires in 30 minutes.</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
  });
};
