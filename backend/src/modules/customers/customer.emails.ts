import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { sendMail } from '../../common/services/mail.service.js';

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const send = async (to: string, subject: string, intro: string, url: string, outro: string) => {
  // Without SMTP (local development) the link is logged so the flow can
  // still be tested by hand.
  if (!env.smtp) {
    logger.warn({ to, url }, `SMTP is not configured; link for "${subject}"`);
    return;
  }
  await sendMail({
    to,
    subject,
    text: `${intro}\n\n${url}\n\n${outro}`,
    html: `<p>${intro}</p><p><a href="${url}">${url}</a></p><p>${outro}</p>`,
  });
};

export const sendVerificationEmail = (to: string, rawToken: string): Promise<void> =>
  send(
    to,
    'Confirm your email — The Lantern Library',
    'Welcome to The Lantern Library! Please confirm your email address. This link expires in 48 hours.',
    `${env.frontendUrl}/account/verify-email?token=${rawToken}`,
    'If you did not create an account, you can ignore this email.'
  );

export const sendCustomerPasswordResetEmail = (to: string, rawToken: string): Promise<void> =>
  send(
    to,
    'Reset your password — The Lantern Library',
    'We received a request to reset your password. This link expires in 30 minutes.',
    `${env.frontendUrl}/account/reset-password?token=${rawToken}`,
    'If you did not request this, you can ignore this email.'
  );

/** Confirms a deletion request was carried out, as the privacy policy promises. */
export const sendAccountDeletedEmail = async (to: string, name: string): Promise<boolean> => {
  if (!env.smtp) {
    logger.warn({ to }, 'SMTP is not configured; account deletion email not sent');
    return false;
  }
  const lines = [
    `Hello ${name},`,
    'As you asked, we have deleted your account at The Lantern Library: your profile, saved addresses, cart, wishlist, sign-in links and email sign-ups.',
    'We keep the records of past orders (items, amount paid and delivery address) for as long as tax and accounting law requires.',
    'You are welcome back any time. Thank you for reading with us.',
  ];
  await sendMail({
    to,
    subject: 'Your account has been deleted — The Lantern Library',
    text: lines.join('\n\n'),
    html: lines.map((line) => `<p>${escapeHtml(line)}</p>`).join(''),
  });
  return true;
};
