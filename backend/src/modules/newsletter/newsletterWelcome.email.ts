import env from '../../config/env.js';
import type { MailMessage } from '../../common/services/mail.service.js';
import {
  EMAIL,
  emailButton,
  emailCard,
  emailIntro,
  emailPage,
  emailPaper,
  emailSignOff,
  emailSmallPrint,
  escapeHtml,
} from '../../common/utils/emailLayout.js';

/** Sent once, when someone joins the list. */
export const newsletterWelcomeEmail = (
  name: string,
  storeName: string,
  unsubscribeLink: string
): Pick<MailMessage, 'subject' | 'text' | 'html'> => {
  const greeting = name ? `Hi ${name},` : 'Hello,';
  // "the The Lantern Library letter" reads wrong.
  const shortName = storeName.replace(/^the\s+/i, '');
  const thanks = `Thank you for joining the ${shortName} letter.`;
  const promise =
    "Now and then we'll write about new arrivals, gatherings and the occasional offer. Never more than a few times a month.";
  const subject = `You're on the ${shortName} list`;

  const text = `${greeting}\n\n${thanks} ${promise}\n\nChanged your mind? Unsubscribe here: ${unsubscribeLink}`;

  const html = emailPage({
    title: subject,
    preview: `${thanks} ${promise}`,
    rows: `${emailIntro(greeting, thanks)}
    ${emailCard({
      storeName,
      label: 'LETTER',
      headline: 'Welcome',
      headlineSize: 38,
      detail: "You're on the list",
    })}
    ${emailPaper(`<p style="margin:0;font-size:17px;line-height:28px;">${escapeHtml(promise)}</p>`)}
    <tr><td style="padding:4px 4px 0;font-family:${EMAIL.serif};color:${EMAIL.ink};text-align:center;">
      ${emailButton('Visit the shop', env.frontendUrl)}
      ${emailSignOff(`Happy reading, ${storeName}`)}
      ${emailSmallPrint('Changed your mind?', { label: 'Unsubscribe here', url: unsubscribeLink })}
    </td></tr>`,
  });

  return { subject, text, html };
};
