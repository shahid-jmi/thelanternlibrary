import type { Request, Response } from 'express';
import logger from '../../common/utils/logger.js';
import { isValidWebhookSignature } from './razorpay.client.js';
import { handleRazorpayWebhook } from '../orders/order.service.js';

/**
 * Razorpay → us. Mounted with express.raw before the JSON parser, because the
 * signature is over the exact bytes sent. Anything unsigned is refused; a
 * valid event is acknowledged even if handling it fails (it's logged), so
 * Razorpay doesn't keep retrying something that will fail the same way.
 */
export const razorpayWebhook = async (req: Request, res: Response): Promise<void> => {
  const signature = req.header('X-Razorpay-Signature') ?? '';
  const raw = req.body as Buffer;
  if (!Buffer.isBuffer(raw) || !isValidWebhookSignature(raw, signature)) {
    res.status(400).json({ message: 'Invalid signature' });
    return;
  }
  try {
    await handleRazorpayWebhook(JSON.parse(raw.toString('utf8')));
  } catch (error) {
    logger.error({ err: error }, 'Razorpay webhook handling failed');
  }
  res.json({ received: true });
};
