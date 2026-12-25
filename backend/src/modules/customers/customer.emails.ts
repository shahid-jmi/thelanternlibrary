import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { sendMail, type MailMessage } from '../../common/services/mail.service.js';
import { accountLinkEmail, accountNoticeEmail } from '../../common/utils/accountEmail.js';

const send = async (
  to: string,
  url: string,
  email: Pick<MailMessage, 'subject' | 'text' | 'html'>
) => {
  // Without SMTP (local development) the link is logged so the flow can
  // still be tested by hand.
  if (!env.smtp) {
    logger.warn({ to, url }, `SMTP is not configured; link for "${email.subject}"`);
    return;
  }
  await sendMail({ to, ...email });
};

export const verificationEmail = (url: string) =>
  accountLinkEmail({
    subject: 'Confirm your email — The Lantern Library',
    label: 'YOUR ACCOUNT',
    headline: 'Confirm your email',
    detail: 'One click and you are all set',
    intro: 'Welcome to The Lantern Library! Please confirm your email address.',
    buttonLabel: 'Confirm my email',
    url,
    notes: [
      'This link expires in 48 hours.',
      'If you did not create an account, you can ignore this email.',
    ],
  });

export const customerPasswordResetEmail = (url: string) =>
  accountLinkEmail({
    subject: 'Reset your password — The Lantern Library',
    label: 'YOUR ACCOUNT',
    headline: 'Reset your password',
    detail: 'Choose a new one',
    intro: 'We received a request to reset your password.',
    buttonLabel: 'Choose a new password',
    url,
    notes: [
      'This link expires in 30 minutes.',
      'If you did not ask for this, you can ignore this email. Your password stays the same.',
    ],
  });

export const sendVerificationEmail = (to: string, rawToken: string): Promise<void> => {
  const url = `${env.frontendUrl}/account/verify-email?token=${rawToken}`;
  return send(to, url, verificationEmail(url));
};

export const sendCustomerPasswordResetEmail = (to: string, rawToken: string): Promise<void> => {
  const url = `${env.frontendUrl}/account/reset-password?token=${rawToken}`;
  return send(to, url, customerPasswordResetEmail(url));
};

export const accountDeletedEmail = (name: string) =>
  accountNoticeEmail({
    subject: 'Your account has been deleted — The Lantern Library',
    label: 'YOUR ACCOUNT',
    headline: 'Account deleted',
    detail: 'As you asked',
    greeting: `Hello ${name},`,
    intro: 'As you asked, we have deleted your account at The Lantern Library.',
    body: [
      'Gone: your profile, saved addresses, cart, wishlist, sign-in links and email sign-ups.',
      'We keep the records of past orders (items, amount paid and delivery address) for as long as tax and accounting law requires.',
      'You are welcome back any time.',
    ],
    button: { label: 'Visit the shop', url: env.frontendUrl },
  });

/** Confirms a deletion request was carried out, as the privacy policy promises. */
export const sendAccountDeletedEmail = async (to: string, name: string): Promise<boolean> => {
  if (!env.smtp) {
    logger.warn({ to }, 'SMTP is not configured; account deletion email not sent');
    return false;
  }
  await sendMail({ to, ...accountDeletedEmail(name) });
  return true;
};
