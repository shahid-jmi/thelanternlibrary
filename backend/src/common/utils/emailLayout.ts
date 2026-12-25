import env from '../../config/env.js';

/**
 * The shop's designed emails: a cream page with a maroon card on top. Tables,
 * inline styles and PNGs because that is what email apps support. Many block
 * images, so nothing the reader needs is only in one. The PNGs live in the
 * frontend's public/email folder.
 */
export const EMAIL = {
  serif: "'EB Garamond',Garamond,Georgia,'Times New Roman',serif",
  ink: '#2e1a08',
  muted: '#6b5233',
  maroon: '#7a2418',
  cream: '#fbf3e4',
  paper: '#fffaf0',
  line: '#dcc9a6',
} as const;

// Printers drop backgrounds unless told not to, which would leave the card's
// cream text on white paper.
const PRINT = '-webkit-print-color-adjust:exact;print-color-adjust:exact;';

export const rupees = (amount: number): string => `₹${amount.toLocaleString('en-IN')}`;

export const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The whole email. `rows` are `<tr>`s in a 520px column; `preview` is the inbox's grey text. */
export const emailPage = (page: { title: string; preview: string; rows: string }): string =>
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(page.title)}</title>
</head>
<body style="margin:0;padding:0;background:#f4ead6;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(page.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4ead6" style="background:#f4ead6;">
<tr><td align="center" style="padding:32px 14px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;text-align:left;">
    ${page.rows}
  </table>
</td></tr>
</table>
</body>
</html>`;

/** Greeting and opening line, above the card. dir="auto": names may be in Urdu. */
export const emailIntro = (greeting: string, intro: string): string =>
  `<tr><td style="padding:0 4px 24px;font-family:${EMAIL.serif};color:${EMAIL.ink};font-size:18px;line-height:29px;">
      <p dir="auto" style="margin:0 0 6px;">${escapeHtml(greeting)}</p>
      <p dir="auto" style="margin:0;">${escapeHtml(intro)}</p>
    </td></tr>`;

/** The name the logo image spells out (frontend/public/email/logo.png, cream on clear). */
const LOGO_NAME = 'The Lantern Library';

/**
 * The line drawing in the card's corner, telling the kinds of email apart:
 * chinar leaves for orders and the shop's letters, lanterns for account
 * emails, a ribbon for gift cards. Drawn by backend/scripts/draw-email-art.mjs.
 */
export type EmailCardArt = 'chinar' | 'lanterns' | 'ribbon';

/** The maroon card: the shop's logo and a label on top, one big line and a smaller one below. */
export const emailCard = (card: {
  storeName: string;
  label: string;
  headline: string;
  headlineSize: number;
  detail: string;
  art?: EmailCardArt;
}): string => {
  const site = escapeHtml(env.frontendUrl);
  const art = `${site}/email/${card.art ?? 'chinar'}.png`;
  const { serif, maroon, cream } = EMAIL;
  return `<tr><td bgcolor="${maroon}" style="background:${maroon};border-radius:8px;padding:10px;${PRINT}">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" background="${art}" style="background:url(${art}) no-repeat right bottom;background-size:190px 150px;border:1px solid #b07a6c;border-radius:5px;${PRINT}font-family:${serif};color:${cream};">
        <tr>
          <td style="padding:20px 0 0 20px;" valign="top">
            <img src="${site}/email/logo.png" width="120" height="77" alt="${escapeHtml(LOGO_NAME)}" style="display:block;border:0;color:${cream};font-family:${serif};font-size:17px;">${
              // The logo already spells out the shop's name; only a
              // different name in Settings is written under it.
              card.storeName.trim().toLowerCase() === LOGO_NAME.toLowerCase()
                ? ''
                : `<p style="margin:6px 0 0;font-family:${serif};color:${cream};font-size:15px;line-height:20px;">${escapeHtml(card.storeName)}</p>`
            }
          </td>
          <td align="right" valign="top" style="padding:24px 20px 0 8px;font-family:${serif};color:${cream};font-size:11px;line-height:16px;letter-spacing:2px;white-space:nowrap;">${escapeHtml(card.label)}</td>
        </tr>
        <tr>
          <td colspan="2" valign="bottom" style="padding:36px 20px 20px;font-family:${serif};color:${cream};">
            <p style="margin:0;font-size:${card.headlineSize}px;line-height:${card.headlineSize + 4}px;">${escapeHtml(card.headline)}</p>
            <p dir="auto" style="margin:8px 0 0;font-size:18px;line-height:28px;font-style:italic;text-align:left;word-break:break-word;">${escapeHtml(card.detail)}</p>
          </td>
        </tr>
      </table>
    </td></tr>`;
};

/** A sheet of paper tucked under the card. `content` is HTML; a table of prices needs slimmer sides on phones. */
export const emailPaper = (content: string, sidePadding = 24): string =>
  `<tr><td style="padding:0 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${EMAIL.paper};border:1px solid ${EMAIL.line};border-top:0;">
          <tr><td style="padding:22px ${sidePadding}px;font-family:${EMAIL.serif};color:${EMAIL.ink};">
            ${content}
          </td></tr>
        </table>
      </td></tr>`;

export const emailButton = (label: string, url: string): string =>
  `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin-top:24px;"><tr>
        <td bgcolor="${EMAIL.maroon}" style="background:${EMAIL.maroon};border-radius:3px;${PRINT}"><a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 32px;font-family:${EMAIL.serif};font-size:17px;line-height:22px;color:${EMAIL.cream};text-decoration:none;">${escapeHtml(label)}</a></td>
      </tr></table>`;

export const emailSignOff = (text: string): string =>
  `<p style="margin:24px 0 0;padding-top:20px;border-top:1px solid ${EMAIL.line};font-size:16px;line-height:24px;font-style:italic;">${escapeHtml(text)}</p>`;

/** One item in a three-column table on the paper: photo, title with details, amount. */
export const emailItemRow = (item: {
  title: string;
  details: string[];
  amount: number;
  coverImageUrl: string | null;
}): string => {
  // Old covers can be site-relative paths, which mean nothing in an email.
  const photo = /^https?:\/\//.test(item.coverImageUrl ?? '')
    ? `<img src="${escapeHtml(item.coverImageUrl!)}" width="40" alt="" style="display:block;width:40px;height:auto;border:0;">`
    : '';
  const cell = `border-bottom:1px solid ${EMAIL.line};padding:12px 0;font-family:${EMAIL.serif};color:${EMAIL.ink};`;
  return `<tr>
              ${photo ? `<td width="40" valign="top" style="${cell}padding-right:10px;">${photo}</td>` : ''}
              <td valign="top"${photo ? '' : ' colspan="2"'} style="${cell}font-size:17px;line-height:23px;overflow-wrap:break-word;"><span dir="auto">${escapeHtml(item.title)}</span><br><span style="font-size:14px;color:${EMAIL.muted};">${escapeHtml(item.details.join(' · '))}</span></td>
              <td valign="top" align="right" style="${cell}padding-left:8px;font-size:17px;line-height:23px;white-space:nowrap;">${rupees(item.amount)}</td>
            </tr>`;
};

/** Small print at the very end, such as how to stop these emails. */
export const emailSmallPrint = (text: string, link: { label: string; url: string }): string =>
  `<p style="margin:14px 0 0;font-size:14px;line-height:22px;color:${EMAIL.muted};">${escapeHtml(text)} <a href="${escapeHtml(link.url)}" style="color:${EMAIL.maroon};">${escapeHtml(link.label)}</a>.</p>`;
