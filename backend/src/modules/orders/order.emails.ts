import { httpUrlOrNull } from '../../common/validation/httpUrl.js';
import env from '../../config/env.js';
import { sendMail } from '../../common/services/mail.service.js';
import { escapeHtml, rupees } from '../../common/utils/emailLayout.js';
import { getSettings } from '../settings/settings.service.js';
import type { AdminOrderDto, ReturnPolicy } from './order.mapper.js';
import { countryName, HOME_COUNTRY } from './countries.js';
import { messagePaper, orderUpdateHtml, parcelPaper } from './orderUpdates.email.js';
import { orderConfirmationHtml, receiptPaper, totalsRows } from './orderConfirmation.email.js';

// The message itself is read in the admin, not sent around by email.
const personalizedNote = (item: AdminOrderDto['items'][number]): string =>
  item.personalization ? ' (personalized)' : '';

const itemLines = (order: AdminOrderDto): string[] =>
  order.items.map(
    (item) =>
      `${item.quantity} × ${item.title}${personalizedNote(item)} — ${rupees(item.lineTotal)}`
  );

// Tells the shop a new order came in, so nobody has to keep refreshing the
// admin panel. Skipped when no notification email is set.
export const sendNewOrderAlert = async (order: AdminOrderDto): Promise<void> => {
  const { notificationEmail } = await getSettings();
  if (!notificationEmail) return;

  const adminUrl = `${env.frontendUrl}/admin/dashboard`;
  const lines = [
    `New order ${order.orderNumber} from ${order.customerName} (${order.customerPhone})`,
    '',
    ...itemLines(order),
    '',
    `Subtotal: ${rupees(order.subtotal)}`,
    ...(order.discount > 0
      ? [`Discount${order.couponCode ? ` (${order.couponCode})` : ''}: −${rupees(order.discount)}`]
      : []),
    `Delivery${order.deliverySpeed === 'express' ? ' (Express)' : ''}: ${rupees(order.deliveryCharge)}`,
    ...(order.codFee > 0 ? [`Cash on delivery fee: ${rupees(order.codFee)}`] : []),
    ...(order.giftWrapFee > 0 ? [`Gift wrap: ${rupees(order.giftWrapFee)}`] : []),
    ...(order.giftCardAmount > 0
      ? [`Gift card (${order.giftCardCode ?? ''}): −${rupees(order.giftCardAmount)}`]
      : []),
    `Total: ${rupees(order.total)}${order.paymentPlan === 'cod' ? ' (cash on delivery)' : ''}`,
    ...(order.deliverySpeed === 'express'
      ? ['', 'Express delivery: pack and send this one first.']
      : []),
    ...(order.giftWrap || order.giftNote
      ? ['', 'Gift order: check the gift wrap and note in the admin before packing.']
      : []),
    '',
    [order.city, order.state, order.country !== HOME_COUNTRY ? countryName(order.country) : '']
      .filter(Boolean)
      .join(', '),
    ...(order.country !== HOME_COUNTRY
      ? ['International order: check the customs form before sending.']
      : []),
    '',
    `Open in admin: ${adminUrl}`,
  ];

  await sendMail({
    to: notificationEmail,
    subject: `New ${order.deliverySpeed === 'express' ? 'EXPRESS ' : ''}order ${order.orderNumber} — ${rupees(order.total)}`,
    text: lines.join('\n'),
    html: lines.map((line) => (line ? `<p>${escapeHtml(line)}</p>` : '')).join(''),
  });
};

export const sendOrderShippedEmail = async (order: AdminOrderDto): Promise<void> => {
  if (!order.customerEmail) return;
  const { store } = await getSettings();
  const { courier, trackingNumber } = order.shipment;
  // Links saved before http(s) was enforced are left out of the email.
  const trackingUrl = httpUrlOrNull(order.shipment.trackingUrl);

  const lines = [
    `Hi ${order.customerName},`,
    '',
    `Your order ${order.orderNumber} from ${store.name} is on its way.`,
    '',
    ...itemLines(order),
    '',
    courier ? `Courier: ${courier}` : '',
    trackingNumber ? `Tracking number: ${trackingNumber}` : '',
    trackingUrl ? `Track your parcel: ${trackingUrl}` : '',
    '',
    'Thank you for shopping with us.',
  ].filter((line, index, all) => line || all[index - 1]);

  await sendMail({
    to: order.customerEmail,
    subject: `Your order ${order.orderNumber} has shipped`,
    text: lines.join('\n'),
    html: orderUpdateHtml(order, {
      storeName: store.name,
      title: `Your order ${order.orderNumber} has shipped`,
      headline: 'On its way',
      intro: `Your order ${order.orderNumber} from ${store.name} is on its way.`,
      paper: parcelPaper(order),
      showAddress: true,
      button: trackingUrl ? { label: 'Track your parcel', url: trackingUrl } : null,
      signOff: 'Thank you for shopping with us.',
    }),
  });
};

// ── Customer emails ─────────────────────────────────────────────────────────

const totalsLines = (order: AdminOrderDto): string[] =>
  totalsRows(order).map(([label, value]) => `${label}: ${value}`);

// Signed-in customers can follow the order in their account; guests have no
// page to link to yet.
// Signed-in customers follow the order in their account; a guest gets their
// private link, but only in the confirmation (the token isn't stored).
const orderLink = (order: AdminOrderDto, guestToken?: string): string | null =>
  order.customerId
    ? `${env.frontendUrl}/account/orders/${order._id.toString()}`
    : guestToken
      ? guestOrderUrl(order._id.toString(), guestToken)
      : null;

export const guestOrderUrl = (id: string, token: string): string =>
  `${env.frontendUrl}/order/${id}?token=${encodeURIComponent(token)}`;

// Greeting, paragraphs, optional order summary, and a link to the order when
// there is one. The HTML puts `headline` on the card; `design` replaces it for
// emails laid out differently.
const sendCustomerEmail = async (
  order: AdminOrderDto,
  subject: string,
  paragraphs: string[],
  {
    withItems = true,
    guestToken,
    headline = '',
    design,
  }: {
    withItems?: boolean;
    guestToken?: string;
    headline?: string;
    design?: (context: { storeName: string; link: string | null }) => string;
  }
): Promise<void> => {
  if (!order.customerEmail) return;
  const { store } = await getSettings();
  const link = orderLink(order, guestToken);
  const lines = [
    `Hi ${order.customerName},`,
    '',
    ...paragraphs.flatMap((paragraph) => [paragraph, '']),
    ...(withItems ? [...itemLines(order), '', ...totalsLines(order), ''] : []),
    ...(link ? [`View your order: ${link}`, ''] : []),
    `Thank you, ${store.name}`,
  ];

  await sendMail({
    to: order.customerEmail,
    subject,
    text: lines.join('\n'),
    html: design
      ? design({ storeName: store.name, link })
      : orderUpdateHtml(order, {
          storeName: store.name,
          title: subject,
          headline,
          intro: paragraphs[0] ?? '',
          paper: withItems ? receiptPaper(order) : messagePaper(paragraphs.slice(1)),
          button: link ? { label: 'View your order', url: link } : null,
          signOff: `Thank you, ${store.name}`,
        }),
  });
};

const payingHow = (order: AdminOrderDto): string =>
  order.paymentStatus === 'paid'
    ? 'Your payment has been received.'
    : order.paymentPlan === 'cod'
      ? 'You chose cash on delivery: please keep the total ready for the courier.'
      : "We haven't received the payment yet; we'll be in touch to arrange it.";

export const sendOrderConfirmationEmail = (
  order: AdminOrderDto,
  guestToken?: string
): Promise<void> => {
  const intro = `Thank you for your order ${order.orderNumber}. ${payingHow(order)}`;
  const delivery = order.deliveryEstimate
    ? `Expected delivery: ${order.deliveryEstimate} after dispatch.`
    : "We'll let you know as soon as it ships.";
  return sendCustomerEmail(order, `Order ${order.orderNumber} confirmed`, [intro, delivery], {
    guestToken,
    design: (context) => orderConfirmationHtml(order, { ...context, intro, delivery }),
  });
};

export const sendPaymentReceivedEmail = (order: AdminOrderDto): Promise<void> =>
  sendCustomerEmail(
    order,
    `Payment received for order ${order.orderNumber}`,
    [
      `We've received your payment of ${rupees(order.total)} for order ${order.orderNumber}. We'll pack it and let you know when it ships.`,
    ],
    { headline: 'Payment received' }
  );

export const sendOrderDeliveredEmail = (
  order: AdminOrderDto,
  returns: ReturnPolicy
): Promise<void> =>
  sendCustomerEmail(
    order,
    `Order ${order.orderNumber} delivered`,
    [
      `Your order ${order.orderNumber} has been delivered. We hope it brings you joy.`,
      returns.enabled
        ? `If something is not right, you can request a return from your order page within ${returns.windowDays} days.`
        : 'If something is not right, please message us and we will make it right.',
      'Enjoyed it? A short review on the book or product page helps other readers.',
    ],
    { withItems: false, headline: 'Delivered' }
  );

export const sendOrderCancelledEmail = (
  order: AdminOrderDto,
  by: 'shop' | 'customer'
): Promise<void> =>
  sendCustomerEmail(
    order,
    `Order ${order.orderNumber} cancelled`,
    [
      by === 'customer'
        ? `Your order ${order.orderNumber} has been cancelled as you asked.`
        : `Your order ${order.orderNumber} has been cancelled. If you weren't expecting this, just reply and we'll help.`,
      order.paymentStatus === 'paid'
        ? `Your payment of ${rupees(order.total)} will be refunded to you.`
        : 'Nothing has been charged.',
    ],
    { withItems: false, headline: 'Order cancelled' }
  );

export const sendReturnDecisionEmail = (order: AdminOrderDto): Promise<void> => {
  const request = order.returnRequest;
  if (!request) return Promise.resolve();
  const approved = request.status === 'approved';
  return sendCustomerEmail(
    order,
    `Your return for order ${order.orderNumber}: ${approved ? 'approved' : 'not approved'}`,
    [
      approved
        ? `We've approved your return for order ${order.orderNumber}. We'll contact you to arrange sending it back, and refund you once it reaches us.`
        : `We're sorry, we couldn't approve the return for order ${order.orderNumber}.`,
      ...(request.resolutionNote ? [`Note from the shop: ${request.resolutionNote}`] : []),
    ],
    { withItems: false, headline: approved ? 'Return approved' : 'Return not approved' }
  );
};

// A short heads-up to the shop (customer cancelled, return requested).
// Skipped when no notification email is set.
export const sendShopNotice = async (
  order: AdminOrderDto,
  subject: string,
  detail: string
): Promise<void> => {
  const { notificationEmail } = await getSettings();
  if (!notificationEmail) return;
  const lines = [
    subject,
    '',
    detail,
    '',
    `${order.customerName} (${order.customerPhone})`,
    '',
    `Open in admin: ${env.frontendUrl}/admin/dashboard?tab=orders`,
  ];
  await sendMail({
    to: notificationEmail,
    subject,
    text: lines.join('\n'),
    html: lines.map((line) => (line ? `<p>${escapeHtml(line)}</p>` : '')).join(''),
  });
};
