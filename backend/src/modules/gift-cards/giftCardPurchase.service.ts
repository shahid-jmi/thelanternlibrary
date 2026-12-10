import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import AppError from '../../common/errors/AppError.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import ValidationError from '../../common/errors/ValidationError.js';
import { nextSequence } from '../../common/models/counter.js';
import { sendMail } from '../../common/services/mail.service.js';
import { getSettings } from '../settings/settings.service.js';
import {
  createRazorpayOrder,
  isValidPaymentSignature,
  razorpayEnabled,
} from '../payments/razorpay.client.js';
import GiftCard, { type GiftCardLean } from './giftCard.model.js';
import GiftCardPurchase, {
  type GiftCardDelivery,
  type GiftCardPurchaseLean,
} from './giftCardPurchase.model.js';
import { issueGiftCard } from './giftCard.service.js';

// Gift cards bought on the site: the customer fills in who it's for, pays
// through Razorpay, and the card is issued and emailed once the payment is
// confirmed — by the checkout callback or the webhook, whichever is first.

export interface GiftCardPurchaseInput {
  amount: number;
  buyerName: string;
  buyerEmail: string;
  recipientName: string;
  recipientEmail: string | null;
  deliverTo: GiftCardDelivery;
  message: string;
}

// What the browser needs to open Razorpay's checkout (same shape as orders).
export interface GiftCardPaymentSession {
  provider: 'razorpay';
  keyId: string;
  razorpayOrderId: string;
  amount: number;
  currency: 'INR';
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  expiresAt: null;
}

export interface StartedGiftCardPurchase {
  _id: string;
  reference: string;
  amount: number;
  payment: GiftCardPaymentSession;
}

// What the buyer sees once paid.
export interface CompletedGiftCardPurchase {
  reference: string;
  amount: number;
  recipientName: string;
  // Where the card's email went.
  emailedTo: string;
  // Shown to the buyer, who paid for it (null if issuing it failed: the shop
  // is told and sends it by hand).
  code: string | null;
  expiresAt: Date | null;
}

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const emailedTo = (purchase: GiftCardPurchaseLean): string =>
  purchase.deliverTo === 'recipient' && purchase.recipientEmail
    ? purchase.recipientEmail
    : purchase.buyerEmail;

export const startGiftCardPurchase = async (
  input: GiftCardPurchaseInput
): Promise<StartedGiftCardPurchase> => {
  const { giftCards, store } = await getSettings();
  if (!giftCards.sellOnline) {
    throw new AppError('Gift cards are not sold on the website right now', 404);
  }
  if (!razorpayEnabled()) {
    throw new AppError('Online payment is not available right now. Please try again later.', 503);
  }
  if (input.amount < giftCards.minAmount || input.amount > giftCards.maxAmount) {
    throw new ValidationError('Validation failed', [
      {
        path: 'amount',
        msg: `Choose an amount from ${rupees(giftCards.minAmount)} to ${rupees(giftCards.maxAmount)}`,
      },
    ]);
  }
  if (input.deliverTo === 'recipient' && !input.recipientEmail) {
    throw new ValidationError('Validation failed', [
      { path: 'recipientEmail', msg: 'Enter the email address to send the gift card to' },
    ]);
  }

  const reference = `GC-${1000 + (await nextSequence('giftCardPurchase'))}`;
  const created = await GiftCardPurchase.create({ ...input, reference });
  const razorpayOrder = await createRazorpayOrder(input.amount * 100, reference, {
    type: 'gift_card',
    purchaseId: created._id.toString(),
  });
  await GiftCardPurchase.updateOne(
    { _id: created._id },
    { $set: { razorpayOrderId: razorpayOrder.id } }
  ).exec();

  return {
    _id: created._id.toString(),
    reference,
    amount: input.amount,
    payment: {
      provider: 'razorpay',
      keyId: env.razorpay!.keyId,
      razorpayOrderId: razorpayOrder.id,
      amount: input.amount * 100,
      currency: 'INR',
      name: store.name,
      description: `${rupees(input.amount)} gift card`,
      prefill: { name: input.buyerName, email: input.buyerEmail, contact: '' },
      expiresAt: null,
    },
  };
};

const sendSaleEmails = async (
  purchase: GiftCardPurchaseLean,
  card: { code: string } | null
): Promise<void> => {
  const { store, notificationEmail } = await getSettings();
  const toRecipient = purchase.deliverTo === 'recipient' && purchase.recipientEmail;

  // The buyer's receipt. (When the card goes to the buyer, its own email
  // carries the code; this is the payment receipt.)
  const receipt = [
    `Hi ${purchase.buyerName},`,
    '',
    `Thank you for buying a ${rupees(purchase.amount)} ${store.name} gift card (${purchase.reference}).`,
    card
      ? toRecipient
        ? `We've emailed it to ${purchase.recipientName || purchase.recipientEmail} at ${purchase.recipientEmail}.`
        : 'We have emailed the gift card to you separately, ready to print or pass on.'
      : "We're preparing the gift card and will email it shortly.",
    '',
    `${store.name}`,
  ];
  await sendMail({
    to: purchase.buyerEmail,
    subject: `Your ${store.name} gift card receipt (${purchase.reference})`,
    text: receipt.join('\n'),
    html: receipt.map((line) => (line ? `<p>${escapeHtml(line)}</p>` : '')).join(''),
  }).catch((error: unknown) => logger.error({ err: error }, 'Failed to send gift card receipt'));

  if (notificationEmail) {
    const alert = [
      `Gift card sold online: ${rupees(purchase.amount)} (${purchase.reference})`,
      `Bought by ${purchase.buyerName} (${purchase.buyerEmail})`,
      `For ${purchase.recipientName || '—'}, emailed to ${emailedTo(purchase)}`,
      card
        ? `Code: ${card.code}`
        : 'The card could not be issued automatically: issue it by hand in the admin.',
    ];
    await sendMail({
      to: notificationEmail,
      subject: `Gift card sold — ${rupees(purchase.amount)}`,
      text: alert.join('\n'),
      html: alert.map((line) => `<p>${escapeHtml(line)}</p>`).join(''),
    }).catch((error: unknown) => logger.error({ err: error }, 'Failed to send gift card alert'));
  }
};

// Marks the purchase paid and issues its card — once, whoever gets here
// first (the claim on status makes the second caller a no-op).
const fulfil = async (purchaseId: string, paymentId: string): Promise<void> => {
  const claimed = await GiftCardPurchase.findOneAndUpdate(
    { _id: purchaseId, status: 'awaiting_payment' },
    { $set: { status: 'paid', paymentId, paidAt: new Date() } },
    { new: true }
  )
    .lean<GiftCardPurchaseLean>()
    .exec();
  if (!claimed) return;

  let card: { _id: unknown; code: string } | null = null;
  try {
    const toRecipient = claimed.deliverTo === 'recipient' && claimed.recipientEmail;
    card = await issueGiftCard(
      {
        value: claimed.amount,
        recipientName: claimed.recipientName,
        recipientEmail: toRecipient ? claimed.recipientEmail : claimed.buyerEmail,
        senderName: claimed.buyerName,
        message: claimed.message,
        expiresAt: null,
        sendEmail: true,
      },
      null,
      {
        reference: claimed.reference,
        buyerName: claimed.buyerName,
        buyerEmail: claimed.buyerEmail,
        paymentId,
      }
    );
    await GiftCardPurchase.updateOne({ _id: claimed._id }, { $set: { giftCard: card._id } }).exec();
  } catch (error) {
    logger.error(
      { err: error, reference: claimed.reference },
      'Gift card paid for but could not be issued'
    );
  }
  await sendSaleEmails(claimed, card);
};

const completedView = async (purchaseId: string): Promise<CompletedGiftCardPurchase> => {
  const purchase = await GiftCardPurchase.findById(purchaseId).lean<GiftCardPurchaseLean>().exec();
  if (!purchase) throw new NotFoundError('Gift card purchase not found');
  const card = purchase.giftCard
    ? await GiftCard.findById(purchase.giftCard).lean<GiftCardLean>().exec()
    : null;
  return {
    reference: purchase.reference,
    amount: purchase.amount,
    recipientName: purchase.recipientName,
    emailedTo: emailedTo(purchase),
    code: card?.code ?? null,
    expiresAt: card?.expiresAt ?? null,
  };
};

export interface GiftCardPaymentProof {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

/**
 * The checkout's "paid" callback. Razorpay's signature proves the payment
 * (a browser can't fake it); it's also what lets this caller see the code.
 */
export const confirmGiftCardPurchase = async (
  purchaseId: string,
  proof: GiftCardPaymentProof
): Promise<CompletedGiftCardPurchase> => {
  const purchase = await GiftCardPurchase.findById(purchaseId).lean<GiftCardPurchaseLean>().exec();
  if (
    !purchase ||
    !razorpayEnabled() ||
    !purchase.razorpayOrderId ||
    proof.razorpay_order_id !== purchase.razorpayOrderId ||
    !isValidPaymentSignature(
      purchase.razorpayOrderId,
      proof.razorpay_payment_id,
      proof.razorpay_signature
    )
  ) {
    throw new ValidationError('Validation failed', [
      {
        path: 'payment',
        msg: 'We could not verify this payment. If money left your account, message us.',
      },
    ]);
  }
  await fulfil(purchaseId, proof.razorpay_payment_id);
  return completedView(purchaseId);
};

/**
 * Razorpay's webhook for a payment on a gift card purchase. Returns false
 * when the Razorpay order isn't one (so it's an order's payment instead).
 */
export const handleGiftCardPayment = async (
  razorpayOrderId: string,
  paymentId: string
): Promise<boolean> => {
  const purchase = await GiftCardPurchase.findOne({ razorpayOrderId })
    .lean<GiftCardPurchaseLean>()
    .exec();
  if (!purchase) return false;
  await fulfil(purchase._id.toString(), paymentId);
  return true;
};
