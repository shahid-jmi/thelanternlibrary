import env from '../../config/env.js';
import type { MailMessage } from '../../common/services/mail.service.js';
import type { GiftCardLean } from './giftCard.model.js';

type EmailedCard = Pick<
  GiftCardLean,
  'code' | 'initialValue' | 'recipientName' | 'senderName' | 'message' | 'expiresAt'
>;

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const longDate = (date: Date) =>
  date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

const SERIF = "'EB Garamond',Garamond,Georgia,'Times New Roman',serif";
const INK = '#2e1a08';
const MAROON = '#7a2418';
const CREAM = '#fbf3e4';
// Printers drop backgrounds unless told not to, which would leave the card's
// cream text on white paper. The amount and code are also in dark text below.
const PRINT = '-webkit-print-color-adjust:exact;print-color-adjust:exact;';

/**
 * The email a gift card arrives in, drawn to match the card on the gift cards
 * page. Tables, inline styles and PNGs because that is what email apps support;
 * many block images, so nothing the recipient needs is only in one.
 * The PNGs live in the frontend's public/email folder.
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
    ? `<tr><td style="padding:0 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fffaf0;border:1px solid #dcc9a6;border-top:0;">
          <tr><td style="padding:22px 24px;font-family:${SERIF};color:${INK};">
            <p dir="auto" style="margin:0;font-size:18px;line-height:30px;font-style:italic;word-break:break-word;">${escapeHtml(card.message).replace(/\r?\n/g, '<br>')}</p>
            ${card.senderName ? `<p dir="auto" style="margin:12px 0 0;font-size:16px;line-height:24px;color:${MAROON};">— ${escapeHtml(card.senderName)}</p>` : ''}
          </td></tr>
        </table>
      </td></tr>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(`${amount} gift card`)}</title>
</head>
<body style="margin:0;padding:0;background:#f4ead6;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4ead6" style="background:#f4ead6;">
<tr><td align="center" style="padding:32px 14px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;text-align:left;">
    <tr><td style="padding:0 4px 24px;font-family:${SERIF};color:${INK};font-size:18px;line-height:29px;">
      <p dir="auto" style="margin:0 0 6px;">${escapeHtml(greeting)}</p>
      <p dir="auto" style="margin:0;">${escapeHtml(intro)}</p>
    </td></tr>
    <tr><td bgcolor="${MAROON}" style="background:${MAROON};border-radius:8px;padding:10px;${PRINT}">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" background="${escapeHtml(site)}/email/chinar.png" style="background:url(${escapeHtml(site)}/email/chinar.png) no-repeat right bottom;background-size:190px 150px;border:1px solid #b07a6c;border-radius:5px;${PRINT}font-family:${SERIF};color:${CREAM};">
        <tr>
          <td style="padding:20px 0 0 20px;" valign="top">
            <table role="presentation" cellpadding="0" cellspacing="0"><tr>
              <td style="padding-right:10px;"><img src="${escapeHtml(site)}/email/lantern.png" width="26" height="40" alt="" style="display:block;border:0;"></td>
              <td style="font-family:${SERIF};color:${CREAM};font-size:17px;line-height:21px;letter-spacing:0.5px;">${escapeHtml(storeName)}</td>
            </tr></table>
          </td>
          <td align="right" valign="top" style="padding:24px 20px 0 8px;font-family:${SERIF};color:${CREAM};font-size:11px;line-height:16px;letter-spacing:2px;white-space:nowrap;">GIFT CARD</td>
        </tr>
        <tr>
          <td colspan="2" valign="bottom" style="padding:36px 20px 20px;font-family:${SERIF};color:${CREAM};">
            <p style="margin:0;font-size:46px;line-height:50px;">${amount}</p>
            <p dir="auto" style="margin:8px 0 0;font-size:18px;line-height:28px;font-style:italic;text-align:left;word-break:break-word;">${card.recipientName ? `For ${escapeHtml(card.recipientName)}` : 'For you'}</p>
          </td>
        </tr>
      </table>
    </td></tr>
    ${note}
    <tr><td style="padding:28px 4px 0;font-family:${SERIF};color:${INK};text-align:center;">
      <p style="margin:0 0 10px;font-size:16px;line-height:24px;">Your gift card code</p>
      <table role="presentation" align="center" cellpadding="0" cellspacing="0"><tr>
        <td style="border:1px dashed ${MAROON};background:#fffaf0;padding:14px 22px;font-family:'Courier New',Courier,monospace;font-size:21px;line-height:28px;font-weight:bold;letter-spacing:1px;color:${MAROON};white-space:nowrap;">${escapeHtml(card.code)}</td>
      </tr></table>
      <p style="margin:12px 0 0;font-size:15px;line-height:23px;color:#6b5233;">Worth ${amount}. Valid until ${validUntil}.</p>
      <table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin-top:24px;"><tr>
        <td bgcolor="${MAROON}" style="background:${MAROON};border-radius:3px;${PRINT}"><a href="${escapeHtml(site)}" style="display:inline-block;padding:13px 32px;font-family:${SERIF};font-size:17px;line-height:22px;color:${CREAM};text-decoration:none;">Choose something you love</a></td>
      </tr></table>
      <p style="margin:24px 0 0;font-size:15px;line-height:24px;color:#6b5233;">Enter the code at checkout on <a href="${escapeHtml(site)}" style="color:${MAROON};">${escapeHtml(site.replace(/^https?:\/\//, ''))}</a>. Any balance left stays on the card for next time.</p>
      <p style="margin:24px 0 0;padding-top:20px;border-top:1px solid #dcc9a6;font-size:16px;line-height:24px;font-style:italic;">Happy reading, ${escapeHtml(storeName)}</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

  return { subject: `A ${amount} gift card for you${from}`, text, html };
};
