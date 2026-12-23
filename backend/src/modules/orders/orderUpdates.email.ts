import {
  EMAIL,
  emailButton,
  emailCard,
  emailIntro,
  emailPage,
  emailPaper,
  emailSignOff,
  escapeHtml,
} from '../../common/utils/emailLayout.js';
import type { AdminOrderDto } from './order.mapper.js';
import { deliveringTo, itemsPaper } from './orderConfirmation.email.js';

/** The rest of the message, on the paper under the card. */
export const messagePaper = (paragraphs: string[]): string =>
  paragraphs.length === 0
    ? ''
    : emailPaper(
        paragraphs
          .map(
            (paragraph, index) =>
              `<p dir="auto" style="margin:${index === 0 ? 0 : 14}px 0 0;font-size:17px;line-height:27px;word-break:break-word;">${escapeHtml(paragraph).replace(/\r?\n/g, '<br>')}</p>`
          )
          .join('')
      );

/** What's in the parcel and how to follow it. */
export const parcelPaper = (order: AdminOrderDto): string => {
  const { courier, trackingNumber } = order.shipment;
  const details: [label: string, value: string | null][] = [
    ['Courier', courier],
    ['Tracking number', trackingNumber],
  ];
  const style = `padding:12px 0 0;font-family:${EMAIL.serif};font-size:16px;line-height:23px;`;
  const rows = details.map(([label, value]) =>
    value
      ? `<tr><td colspan="3" style="${style}color:${EMAIL.muted};word-break:break-word;">${label}: <span style="color:${EMAIL.ink};">${escapeHtml(value)}</span></td></tr>`
      : ''
  );
  return itemsPaper(order, rows.join(''));
};

/** News about an order: paid, shipped, delivered, cancelled or a return decided. */
export const orderUpdateHtml = (
  order: AdminOrderDto,
  email: {
    storeName: string;
    title: string;
    headline: string;
    intro: string;
    /** From messagePaper, parcelPaper or receiptPaper; may be empty. */
    paper: string;
    showAddress?: boolean;
    button: { label: string; url: string } | null;
    signOff: string;
  }
): string =>
  emailPage({
    title: email.title,
    preview: email.intro,
    rows: `${emailIntro(`Hi ${order.customerName},`, email.intro)}
    ${emailCard({
      storeName: email.storeName,
      label: 'ORDER',
      headline: email.headline,
      headlineSize: 34,
      detail: `Order ${order.orderNumber}`,
    })}
    ${email.paper}
    <tr><td style="padding:${email.showAddress ? 28 : 4}px 4px 0;font-family:${EMAIL.serif};color:${EMAIL.ink};text-align:center;">
      ${email.showAddress ? deliveringTo(order) : ''}
      ${email.button ? emailButton(email.button.label, email.button.url) : ''}
      ${emailSignOff(email.signOff)}
    </td></tr>`,
  });
