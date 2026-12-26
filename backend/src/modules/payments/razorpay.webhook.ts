import type { Request, Response } from 'express';
import { reportError } from '../../common/alerts/alerts.js';
import { isValidWebhookSignature } from './razorpay.client.js';
import { handleRazorpayWebhook } from '../orders/order.service.js';
import { handleGiftCardPayment } from '../gift-cards/giftCardPurchase.service.js';

/**
 * Razorpay → us. Mounted with express.raw before the JSON parser, because the
 * signature is over the exact bytes sent. Anything unsigned is refused; a
 * valid event is acknowledged even if handling it fails (it's reported to
 * Sentry), so Razorpay doesn't keep retrying something that will fail the
 * same way; the payment check (payment.reconcile.ts) picks up any payment
 * it missed.
 */
export const razorpayWebhook = async (req: Request, res: Response): Promise<void> => {
  const signature = req.header('X-Razorpay-Signature') ?? '';
  const raw = req.body as Buffer;
  if (!Buffer.isBuffer(raw) || !isValidWebhookSignature(raw, signature)) {
    res.status(400).json({ message: 'Invalid signature' });
    return;
  }
  try {
    const event = JSON.parse(raw.toString('utf8')) as {
      event: string;
      payload?: { payment?: { entity?: { id: string; order_id: string } } };
    };
    const payment = event.payload?.payment?.entity;
    // A gift card bought on the site, or else an order's payment.
    const giftCard =
      payment &&
      (event.event === 'payment.captured' || event.event === 'order.paid') &&
      (await handleGiftCardPayment(payment.order_id, payment.id));
    if (!giftCard)
      await handleRazorpayWebhook(event as Parameters<typeof handleRazorpayWebhook>[0]);
  } catch (error) {
    reportError(error, 'Razorpay webhook handling failed', 'webhook');
  }
  res.json({ received: true });
};
