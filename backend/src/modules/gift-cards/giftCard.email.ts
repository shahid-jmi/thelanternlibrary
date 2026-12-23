import env from '../../config/env.js';
import {
  EMAIL,
  emailButton,
  emailCard,
  emailIntro,
  emailPage,
  emailPaper,
  emailSignOff,
  escapeHtml,
  rupees,
} from '../../common/utils/emailLayout.js';
import type { MailMessage } from '../../common/services/mail.service.js';
import type { GiftCardLean } from './giftCard.model.js';

type EmailedCard = Pick<
  GiftCardLean,
  'code' | 'initialValue' | 'recipientName' | 'senderName' | 'message' | 'expiresAt'
>;

const longDate = (date: Date) =>
  date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

/**
 * The email a gift card arrives in, drawn to match the card on the gift cards
 * page. The amount and code are repeated in dark text below the card, for
 * printers that drop its background.
 */
export const giftCardEmail = (
  card: EmailedCard,
  storeName: string
): Pick<MailMessage, 'subject' | 'text' | 'html'> => {
  const amount = rupees(card.initialValue);
  const from = card.senderName ? ` from ${card.senderName}` : '';
  const greeting = card.recipientName ? `Hi ${card.recipientName},` : 'Hello,';
  const intro = `You've been given a ${amount} ${storeName} gift card${from}.`;
  const validUntil = longDate(card.expiresAt);
  const site = env.frontendUrl;

  const text = [
    greeting,
    '',
    intro,
    ...(card.message ? ['', `“${card.message}”`] : []),
    '',
    `Your code: ${card.code}`,
    `Use it at checkout on ${site}. Valid until ${validUntil}. Any balance left stays on the card for next time.`,
    '',
    `Happy reading, ${storeName}`,
  ].join('\n');

  // dir="auto": names and messages may be in Urdu.
  const note = card.message
    ? emailPaper(`<p dir="auto" style="margin:0;font-size:18px;line-height:30px;font-style:italic;word-break:break-word;">${escapeHtml(card.message).replace(/\r?\n/g, '<br>')}</p>
            ${card.senderName ? `<p dir="auto" style="margin:12px 0 0;font-size:16px;line-height:24px;color:${EMAIL.maroon};">— ${escapeHtml(card.senderName)}</p>` : ''}`)
    : '';

  const html = emailPage({
    title: `${amount} gift card`,
    preview: intro,
    rows: `${emailIntro(greeting, intro)}
    ${emailCard({
      storeName,
      label: 'GIFT CARD',
      headline: amount,
      headlineSize: 46,
      detail: card.recipientName ? `For ${card.recipientName}` : 'For you',
    })}
    ${note}
    <tr><td style="padding:28px 4px 0;font-family:${EMAIL.serif};color:${EMAIL.ink};text-align:center;">
      <p style="margin:0 0 10px;font-size:16px;line-height:24px;">Your gift card code</p>
      <table role="presentation" align="center" cellpadding="0" cellspacing="0"><tr>
        <td style="border:1px dashed ${EMAIL.maroon};background:${EMAIL.paper};padding:14px 22px;font-family:'Courier New',Courier,monospace;font-size:21px;line-height:28px;font-weight:bold;letter-spacing:1px;color:${EMAIL.maroon};white-space:nowrap;">${escapeHtml(card.code)}</td>
      </tr></table>
      <p style="margin:12px 0 0;font-size:15px;line-height:23px;color:${EMAIL.muted};">Worth ${amount}. Valid until ${validUntil}.</p>
      ${emailButton('Choose something you love', site)}
      <p style="margin:24px 0 0;font-size:15px;line-height:24px;color:${EMAIL.muted};">Enter the code at checkout on <a href="${escapeHtml(site)}" style="color:${EMAIL.maroon};">${escapeHtml(site.replace(/^https?:\/\//, ''))}</a>. Any balance left stays on the card for next time.</p>
      ${emailSignOff(`Happy reading, ${storeName}`)}
    </td></tr>`,
  });

  return { subject: `A ${amount} gift card for you${from}`, text, html };
};
