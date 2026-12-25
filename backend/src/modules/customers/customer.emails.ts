import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import { sendMail, type MailMessage } from '../../common/services/mail.service.js';
import {
  accountCodeEmail,
  accountLinkEmail,
  accountNoticeEmail,
} from '../../common/utils/accountEmail.js';
import { CODE_TTL_MS } from '../../common/oneTimeCodes/oneTimeCode.service.js';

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

export const verificationCodeEmail = (code: string) =>
  accountCodeEmail({
    code,
    intro: 'Here is the code to confirm your email for The Lantern Library.',
    minutes: CODE_TTL_MS / 60_000,
    ignoreNote: "If you didn't try to create an account or sign in, you can ignore this email.",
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

/** The code that confirms the email: at sign-up, or signing in before confirming. */
export const sendVerificationCodeEmail = async (to: string, code: string): Promise<void> => {
  // Without SMTP (local development) the code is logged so sign-up can
  // still be tested by hand.
  if (!env.smtp) {
    logger.warn({ to, code }, 'SMTP is not configured; email confirmation code');
    return;
  }
  await sendMail({ to, ...verificationCodeEmail(code) });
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
