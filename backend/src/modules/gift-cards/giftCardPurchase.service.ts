import env from '../../config/env.js';
import { raiseAlert, reportError } from '../../common/alerts/alerts.js';
import { fingerprintOf, runIdempotent } from '../../common/idempotency/idempotency.js';
import AppError from '../../common/errors/AppError.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import { fieldError } from '../../common/errors/ValidationError.js';
import { nextSequence } from '../../common/models/counter.js';
import { sendMail } from '../../common/services/mail.service.js';
import { getSettings } from '../settings/settings.service.js';
import {
  createRazorpayOrder,
  isValidPaymentSignature,
  razorpayEnabled,
  toPaise,
} from '../payments/razorpay.client.js';
import GiftCard, { type GiftCardLean } from './giftCard.model.js';
import GiftCardPurchase, {
  type GiftCardDelivery,
  type GiftCardPurchaseLean,
} from './giftCardPurchase.model.js';
import { issueGiftCard } from './giftCard.service.js';
import { giftCardReceiptEmail, type ReceiptDelivery } from './giftCard.email.js';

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

/**
 * Starts buying a gift card. With an idempotency key (the Idempotency-Key
 * header), a repeated request returns the same purchase and Razorpay order
 * instead of starting a second one (see idempotency.ts).
 */
export const startGiftCardPurchase = (
  input: GiftCardPurchaseInput,
  idempotencyKey: string | null = null
): Promise<StartedGiftCardPurchase> =>
  runIdempotent({
    kind: 'gift-card',
    key: idempotencyKey,
    fingerprint: fingerprintOf(input),
    run: (remember) => startPurchase(input, remember),
    replay: async (purchaseId) => {
      const purchase = await GiftCardPurchase.findById(purchaseId)
        .lean<GiftCardPurchaseLean>()
        .exec();
      if (!purchase?.razorpayOrderId) throw new NotFoundError('Gift card purchase not found');
      return startedView(purchase, purchase.razorpayOrderId);
    },
  });

const startedView = async (
  purchase: Pick<GiftCardPurchaseLean, '_id' | 'reference' | 'amount' | 'buyerName' | 'buyerEmail'>,
  razorpayOrderId: string
): Promise<StartedGiftCardPurchase> => {
  const { store } = await getSettings();
  return {
    _id: purchase._id.toString(),
    reference: purchase.reference,
    amount: purchase.amount,
    payment: {
      provider: 'razorpay',
      keyId: env.razorpay!.keyId,
      razorpayOrderId,
      amount: toPaise(purchase.amount),
      currency: 'INR',
      name: store.name,
      description: `${rupees(purchase.amount)} gift card`,
      prefill: { name: purchase.buyerName, email: purchase.buyerEmail, contact: '' },
      expiresAt: null,
    },
  };
};

const startPurchase = async (
  input: GiftCardPurchaseInput,
  remember: (purchaseId: string) => Promise<void>
): Promise<StartedGiftCardPurchase> => {
  const { giftCards } = await getSettings();
  if (!giftCards.sellOnline) {
    throw new AppError('Gift cards are not sold on the website right now', 404);
  }
  if (!razorpayEnabled()) {
    throw new AppError('Online payment is not available right now. Please try again later.', 503);
  }
  if (input.amount < giftCards.minAmount || input.amount > giftCards.maxAmount) {
    throw fieldError(
      'amount',
      `Choose an amount from ${rupees(giftCards.minAmount)} to ${rupees(giftCards.maxAmount)}`
    );
  }
  if (input.deliverTo === 'recipient' && !input.recipientEmail) {
    throw fieldError('recipientEmail', 'Enter the email address to send the gift card to');
  }

  const reference = `GC-${1000 + (await nextSequence('giftCardPurchase'))}`;
  const created = await GiftCardPurchase.create({ ...input, reference });
  const razorpayOrder = await createRazorpayOrder(toPaise(input.amount), reference, {
    type: 'gift_card',
    purchaseId: created._id.toString(),
  });
  await GiftCardPurchase.updateOne(
    { _id: created._id },
    { $set: { razorpayOrderId: razorpayOrder.id } }
  ).exec();
  // From here a repeated request gets this purchase back.
  await remember(created._id.toString());
  return startedView({ ...input, _id: created._id, reference }, razorpayOrder.id);
};

const sendSaleEmails = async (
  purchase: GiftCardPurchaseLean,
  card: { code: string } | null
): Promise<void> => {
  const { store, notificationEmail } = await getSettings();
  const toRecipient = purchase.deliverTo === 'recipient' && purchase.recipientEmail;

  // The buyer's receipt. (When the card goes to the buyer, its own email
  // carries the code; this is the payment receipt.)
  const delivery: ReceiptDelivery = !card
    ? { to: 'pending' }
    : toRecipient
      ? { to: 'recipient', name: purchase.recipientName, email: purchase.recipientEmail! }
      : { to: 'buyer' };
  await sendMail({
    to: purchase.buyerEmail,
    ...giftCardReceiptEmail(purchase, delivery, store.name),
  }).catch((error: unknown) =>
    reportError(error, 'Failed to send gift card receipt', 'email', {
      reference: purchase.reference,
    })
  );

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
    }).catch((error: unknown) =>
      reportError(error, 'Failed to send gift card alert', 'email', {
        reference: purchase.reference,
      })
    );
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
    reportError(error, 'Gift card paid for but could not be issued', 'payment', {
      reference: claimed.reference,
    });
  }
  // The sale stands whatever happens to its emails.
  await sendSaleEmails(claimed, card).catch((error: unknown) =>
    reportError(error, 'Failed to send gift card sale emails', 'email', {
      reference: claimed.reference,
    })
  );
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
    throw fieldError(
      'payment',
      'We could not verify this payment. If money left your account, message us.'
    );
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

// How long a paid purchase may go without its card before the shop is told:
// longer than issuing and emailing it ever takes.
export const UNISSUED_ALERT_AFTER_MS = 10 * 60 * 1000;

export type GiftCardReconcileOutcome = 'issued' | 'already_issued' | 'needs_review' | 'waiting';

/**
 * The payment check's half for gift cards: a captured Razorpay payment for a
 * purchase. Issues the card if nothing else did (the same claim as the
 * callback and webhook, so it happens once). A card that couldn't be issued,
 * or a second payment for the same purchase, is alerted to the shop once:
 * issuing again could create a second card.
 */
export const reconcileGiftCardPayment = async (
  purchase: GiftCardPurchaseLean,
  paymentId: string,
  now = new Date()
): Promise<GiftCardReconcileOutcome> => {
  if (purchase.status === 'awaiting_payment') {
    await fulfil(purchase._id.toString(), paymentId);
    const after = await GiftCardPurchase.findById(purchase._id).lean<GiftCardPurchaseLean>().exec();
    if (after?.paymentId === paymentId) return after.giftCard ? 'issued' : 'waiting';
    purchase = after ?? purchase;
  }
  if (purchase.paymentId && purchase.paymentId !== paymentId) {
    await raiseAlert({
      key: `gift-card-review:${paymentId}`,
      subject: `Gift card purchase ${purchase.reference} was paid twice`,
      lines: [
        `Razorpay payment ${paymentId} is a second payment for gift card purchase ${purchase.reference} (already paid by ${purchase.paymentId}).`,
        'Refund one of them in Razorpay.',
      ],
    });
    return 'needs_review';
  }
  if (purchase.giftCard) return 'already_issued';
  const paidAt = purchase.paidAt?.getTime() ?? now.getTime();
  if (now.getTime() - paidAt < UNISSUED_ALERT_AFTER_MS) return 'waiting';
  await raiseAlert({
    key: `gift-card-unissued:${purchase.reference}`,
    subject: `Gift card purchase ${purchase.reference} was paid but no card was issued`,
    lines: [
      `Gift card purchase ${purchase.reference} (₹${purchase.amount}) was paid with Razorpay payment ${paymentId}, but its card was not issued.`,
      'Check the gift cards list first (it may exist without being linked), then issue it by hand and send it.',
    ],
  });
  return 'needs_review';
};
