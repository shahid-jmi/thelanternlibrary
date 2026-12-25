import type { MailMessage } from '../services/mail.service.js';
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
} from './emailLayout.js';

/** Account emails name the shop the way their subjects always have. */
export const ACCOUNT_EMAIL_STORE = 'The Lantern Library';

const paragraphs = (lines: string[]): string =>
  lines
    .map(
      (line, i) =>
        `<p dir="auto" style="margin:${i === 0 ? 0 : 14}px 0 0;font-size:17px;line-height:28px;">${escapeHtml(line)}</p>`
    )
    .join('');

/**
 * An account email built around one link: confirm an email address, reset a
 * password. The link is a button, and written out too for apps that hide
 * buttons or block styles.
 */
export const accountLinkEmail = (email: {
  subject: string;
  /** The card's small capitals, e.g. "YOUR ACCOUNT". */
  label: string;
  headline: string;
  detail: string;
  intro: string;
  buttonLabel: string;
  url: string;
  /** Under the card: when the link expires, what to do if it wasn't you. */
  notes: string[];
}): Pick<MailMessage, 'subject' | 'text' | 'html'> => {
  const greeting = 'Hello,';
  const text = [greeting, '', email.intro, '', email.url, '', ...email.notes].join('\n');
  const html = emailPage({
    title: email.subject,
    preview: email.intro,
    rows: `${emailIntro(greeting, email.intro)}
    ${emailCard({
      storeName: ACCOUNT_EMAIL_STORE,
      label: email.label,
      headline: email.headline,
      headlineSize: 32,
      art: 'lanterns',
      detail: email.detail,
    })}
    ${emailPaper(paragraphs(email.notes))}
    <tr><td style="padding:4px 4px 0;font-family:${EMAIL.serif};color:${EMAIL.ink};text-align:center;">
      ${emailButton(email.buttonLabel, email.url)}
      ${emailSignOff(`Thank you, ${ACCOUNT_EMAIL_STORE}`)}
      ${emailSmallPrint('Button not working? Open this link:', { label: email.url, url: email.url })}
    </td></tr>`,
  });
  return { subject: email.subject, text, html };
};

/** An account email with no link to follow, such as "your account was deleted". */
export const accountNoticeEmail = (email: {
  subject: string;
  label: string;
  headline: string;
  detail: string;
  greeting: string;
  intro: string;
  body: string[];
  button: { label: string; url: string };
}): Pick<MailMessage, 'subject' | 'text' | 'html'> => {
  const text = [email.greeting, '', email.intro, '', ...email.body.flatMap((line) => [line, ''])]
    .join('\n')
    .trimEnd();
  const html = emailPage({
    title: email.subject,
    preview: email.intro,
    rows: `${emailIntro(email.greeting, email.intro)}
    ${emailCard({
      storeName: ACCOUNT_EMAIL_STORE,
      label: email.label,
      headline: email.headline,
      headlineSize: 32,
      art: 'lanterns',
      detail: email.detail,
    })}
    ${emailPaper(paragraphs(email.body))}
    <tr><td style="padding:4px 4px 0;font-family:${EMAIL.serif};color:${EMAIL.ink};text-align:center;">
      ${emailButton(email.button.label, email.button.url)}
      ${emailSignOff(`Thank you for reading with us, ${ACCOUNT_EMAIL_STORE}`)}
    </td></tr>`,
  });
  return { subject: email.subject, text, html };
};
