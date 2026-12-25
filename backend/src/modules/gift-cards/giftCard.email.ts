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
      art: 'ribbon',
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

/** Where the bought card went, for the buyer's receipt. */
export type ReceiptDelivery =
  | { to: 'recipient'; name: string; email: string }
  | { to: 'buyer' }
  /** Paid, but the card couldn't be issued automatically yet. */
  | { to: 'pending' };

/**
 * The buyer's payment receipt for a gift card bought online. The card itself
 * travels in its own email (giftCardEmail), so this one carries no code.
 */
export const giftCardReceiptEmail = (
  purchase: { buyerName: string; amount: number; reference: string },
  delivery: ReceiptDelivery,
  storeName: string
): Pick<MailMessage, 'subject' | 'text' | 'html'> => {
  const amount = rupees(purchase.amount);
  const greeting = `Hi ${purchase.buyerName},`;
  const intro = `Thank you for buying a ${amount} ${storeName} gift card.`;
  const where =
    delivery.to === 'recipient'
      ? `We've emailed it to ${delivery.name || delivery.email} at ${delivery.email}.`
      : delivery.to === 'buyer'
        ? 'We have emailed the gift card to you separately, ready to print or pass on.'
        : "We're preparing the gift card and will email it shortly.";
  const subject = `Your ${storeName} gift card receipt (${purchase.reference})`;

  const text = [
    greeting,
    '',
    intro,
    '',
    `Amount paid: ${amount}`,
    `Reference: ${purchase.reference}`,
    '',
    where,
    '',
    `Happy reading, ${storeName}`,
  ].join('\n');

  const row = (label: string, value: string) =>
    `<tr>
              <td style="padding:4px 0;font-size:16px;line-height:24px;color:${EMAIL.muted};">${escapeHtml(label)}</td>
              <td align="right" style="padding:4px 0;font-size:16px;line-height:24px;">${escapeHtml(value)}</td>
            </tr>`;

  const html = emailPage({
    title: subject,
    preview: `${intro} ${where}`,
    rows: `${emailIntro(greeting, intro)}
    ${emailCard({
      storeName,
      label: 'RECEIPT',
      headline: amount,
      headlineSize: 46,
      detail: 'Gift card, paid',
      art: 'ribbon',
    })}
    ${emailPaper(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${row('Amount paid', amount)}
            ${row('Reference', purchase.reference)}
            </table>
            <p dir="auto" style="margin:16px 0 0;padding-top:14px;border-top:1px solid ${EMAIL.line};font-size:17px;line-height:28px;">${escapeHtml(where)}</p>`)}
    <tr><td style="padding:4px 4px 0;font-family:${EMAIL.serif};color:${EMAIL.ink};text-align:center;">
      ${emailButton('Visit the shop', env.frontendUrl)}
      ${emailSignOff(`Happy reading, ${storeName}`)}
    </td></tr>`,
  });

  return { subject, text, html };
};
