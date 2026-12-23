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
import type { AdminOrderDto } from './order.mapper.js';
import { countryName, HOME_COUNTRY } from './countries.js';

/** What the customer pays, line by line, ending with the total. */
export const totalsRows = (order: AdminOrderDto): [label: string, value: string][] => [
  ['Subtotal', rupees(order.subtotal)],
  ...(order.discount > 0
    ? ([
        [
          `Discount${order.couponCode ? ` (${order.couponCode})` : ''}`,
          `−${rupees(order.discount)}`,
        ],
      ] as [string, string][])
    : []),
  [
    `Delivery${order.deliverySpeed === 'express' ? ' (Express)' : ''}`,
    order.deliveryCharge === 0 ? 'Free' : rupees(order.deliveryCharge),
  ],
  ...(order.codFee > 0
    ? ([['Cash on delivery fee', rupees(order.codFee)]] as [string, string][])
    : []),
  ...(order.giftWrapFee > 0
    ? ([['Gift wrap', rupees(order.giftWrapFee)]] as [string, string][])
    : []),
  ...(order.giftCardAmount > 0
    ? ([[`Gift card (${order.giftCardCode ?? ''})`, `−${rupees(order.giftCardAmount)}`]] as [
        string,
        string,
      ][])
    : []),
  ['Total', rupees(order.total)],
];

const itemRow = (item: AdminOrderDto['items'][number]): string => {
  // Old covers can be site-relative paths, which mean nothing in an email.
  const photo = /^https?:\/\//.test(item.coverImageUrl ?? '')
    ? `<img src="${escapeHtml(item.coverImageUrl!)}" width="40" alt="" style="display:block;width:40px;height:auto;border:0;">`
    : '';
  const details = [
    `Quantity ${item.quantity}`,
    // The message itself is read on the order page, not sent around by email.
    ...(item.personalization ? ['Personalized'] : []),
  ].join(' · ');
  const cell = `border-bottom:1px solid ${EMAIL.line};padding:12px 0;font-family:${EMAIL.serif};color:${EMAIL.ink};`;
  return `<tr>
              ${photo ? `<td width="40" valign="top" style="${cell}padding-right:10px;">${photo}</td>` : ''}
              <td valign="top"${photo ? '' : ' colspan="2"'} style="${cell}font-size:17px;line-height:23px;overflow-wrap:break-word;"><span dir="auto">${escapeHtml(item.title)}</span><br><span style="font-size:14px;color:${EMAIL.muted};">${details}</span></td>
              <td valign="top" align="right" style="${cell}padding-left:8px;font-size:17px;line-height:23px;white-space:nowrap;">${rupees(item.lineTotal)}</td>
            </tr>`;
};

const totalRow = ([label, value]: [string, string], index: number, all: unknown[]): string => {
  const last = index === all.length - 1;
  const style = `font-family:${EMAIL.serif};${
    last
      ? `padding:12px 0 0;font-size:19px;line-height:26px;color:${EMAIL.maroon};`
      : `padding:${index === 0 ? 14 : 4}px 0 0;font-size:15px;line-height:22px;color:${EMAIL.muted};`
  }`;
  return `<tr><td colspan="2" style="${style}word-break:break-word;">${escapeHtml(label)}</td><td align="right" valign="top" style="${style}padding-left:8px;white-space:nowrap;">${value}</td></tr>`;
};

/** The order's items, with more table rows below them, on the paper under the card. */
export const itemsPaper = (order: AdminOrderDto, rows: string): string =>
  emailPaper(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${order.items.map(itemRow).join('')}
            ${rows}
            </table>`,
    14
  );

/** Items and what was paid for them, ending with the total. */
export const receiptPaper = (order: AdminOrderDto): string =>
  itemsPaper(order, totalsRows(order).map(totalRow).join(''));

export const deliveringTo = (order: AdminOrderDto): string => {
  const address = [
    order.customerName,
    order.addressLine,
    order.locality,
    [order.city, order.state, order.pincode].filter(Boolean).join(', '),
    order.country !== HOME_COUNTRY ? countryName(order.country) : '',
  ].filter(Boolean);

  return `<p style="margin:0 0 6px;font-size:16px;line-height:24px;color:${EMAIL.maroon};">Delivering to</p>
      <p dir="auto" style="margin:0;font-size:16px;line-height:25px;text-align:center;word-break:break-word;">${address.map(escapeHtml).join('<br>')}</p>`;
};

/** The confirmation as a receipt tucked under the shop's card. */
export const orderConfirmationHtml = (
  order: AdminOrderDto,
  {
    storeName,
    intro,
    delivery,
    link,
  }: { storeName: string; intro: string; delivery: string; link: string | null }
): string =>
  emailPage({
    title: `Order ${order.orderNumber} confirmed`,
    preview: intro,
    rows: `${emailIntro(`Hi ${order.customerName},`, intro)}
    ${emailCard({
      storeName,
      label: 'ORDER',
      headline: 'Thank you',
      headlineSize: 38,
      detail: `Order ${order.orderNumber} confirmed`,
    })}
    ${receiptPaper(order)}
    <tr><td style="padding:28px 4px 0;font-family:${EMAIL.serif};color:${EMAIL.ink};text-align:center;">
      ${deliveringTo(order)}
      <p style="margin:14px 0 0;font-size:15px;line-height:24px;color:${EMAIL.muted};">${escapeHtml(delivery)}</p>
      ${link ? emailButton('View your order', link) : ''}
      ${emailSignOff(`Thank you, ${storeName}`)}
    </td></tr>`,
  });
