import env from '../../config/env.js';
import type { MailMessage } from '../../common/services/mail.service.js';
import {
  EMAIL,
  emailButton,
  emailCard,
  emailIntro,
  emailItemRow,
  emailPage,
  emailPaper,
  emailSignOff,
  emailSmallPrint,
  rupees,
} from '../../common/utils/emailLayout.js';

export interface ReminderItem {
  title: string;
  /** For one copy. */
  price: number;
  quantity: number;
  coverImageUrl: string | null;
  personalized: boolean;
}

export const cartReminderEmail = (
  customerName: string,
  items: ReminderItem[],
  storeName: string,
  unsubscribeUrl: string
): Pick<MailMessage, 'subject' | 'text' | 'html'> => {
  const cartUrl = `${env.frontendUrl}/cart`;
  const greeting = `Hi ${customerName},`;
  const intro = 'You left a few things in your cart. They are still waiting for you:';
  const subject = `Still thinking it over? Your cart at ${storeName}`;

  const text = [
    greeting,
    '',
    intro,
    '',
    ...items.map(
      (item) => `${item.quantity} × ${item.title} — ${rupees(item.price * item.quantity)}`
    ),
    '',
    `Finish your order: ${cartUrl}`,
    '',
    `Thank you, ${storeName}`,
    '',
    `Don't want these reminders? Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n');

  const rows = items.map((item) =>
    emailItemRow({
      title: item.title,
      amount: item.price * item.quantity,
      coverImageUrl: item.coverImageUrl,
      details: [`Quantity ${item.quantity}`, ...(item.personalized ? ['Personalized'] : [])],
    })
  );

  const html = emailPage({
    title: subject,
    preview: intro,
    rows: `${emailIntro(greeting, intro)}
    ${emailCard({
      storeName,
      label: 'YOUR CART',
      headline: 'Still thinking it over?',
      headlineSize: 32,
      detail: 'Your cart is waiting',
    })}
    ${emailPaper(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${rows.join('')}
            </table>`,
      14
    )}
    <tr><td style="padding:4px 4px 0;font-family:${EMAIL.serif};color:${EMAIL.ink};text-align:center;">
      ${emailButton('Finish your order', cartUrl)}
      ${emailSignOff(`Thank you, ${storeName}`)}
      ${emailSmallPrint("Don't want these reminders?", { label: 'Unsubscribe', url: unsubscribeUrl })}
    </td></tr>`,
  });

  return { subject, text, html };
};
