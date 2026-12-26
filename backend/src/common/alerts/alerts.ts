import * as Sentry from '@sentry/node';
import env from '../../config/env.js';
import logger from '../utils/logger.js';
import { sendMail } from '../services/mail.service.js';
import { getSettings } from '../../modules/settings/settings.service.js';
import Alert from './alert.model.js';

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export { reportError } from './reportError.js';

export interface ShopAlert {
  /** Raised once per key, however many runs see the problem. */
  key: string;
  /** Short and free of personal data: it goes to Sentry too. */
  subject: string;
  /** The email's body, for the shop's own inbox (may name the order). */
  lines: string[];
}

/**
 * Tells the shop about something that needs a person: emailed to the
 * notification address, and sent to Sentry. Each key is raised once (the
 * insert is the claim, so two jobs at once still send one alert). Returns
 * true if this call raised it. Never throws.
 */
export const raiseAlert = async ({ key, subject, lines }: ShopAlert): Promise<boolean> => {
  try {
    await Alert.create({ _id: key, subject });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return false;
    logger.error({ err: error, key }, 'Could not record an alert; sending it anyway');
  }
  logger.error({ alert: key }, subject);
  if (env.sentryDsn) {
    try {
      Sentry.withScope((scope) => {
        scope.setTag('area', 'alert');
        scope.setContext('alert', { key });
        Sentry.captureMessage(subject, 'error');
      });
    } catch {
      // Ignore: the email below still goes.
    }
  }
  try {
    const { notificationEmail } = await getSettings();
    if (notificationEmail) {
      await sendMail({
        to: notificationEmail,
        subject: `Needs attention: ${subject}`,
        text: [subject, '', ...lines].join('\n'),
        html: [subject, ...lines].map((line) => `<p>${escapeHtml(line)}</p>`).join(''),
      });
    }
  } catch (error) {
    logger.error({ err: error, key }, 'Failed to email an alert');
  }
  return true;
};
