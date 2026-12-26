import { createHmac, timingSafeEqual } from 'node:crypto';
import env from '../../config/env.js';
import AppError from '../../common/errors/AppError.js';

// A thin client for the parts of Razorpay's REST API the shop uses
// (https://razorpay.com/docs/api/). Amounts are in paise.
const API = 'https://api.razorpay.com/v1';
const TIMEOUT_MS = 10_000;

export const razorpayEnabled = (): boolean => env.razorpay !== null;

// Razorpay rejects fractional paise, and 150.99 * 100 is 15098.999… in
// floating point.
export const toPaise = (rupees: number): number => Math.round(rupees * 100);

const config = () => {
  if (!env.razorpay) throw new AppError('Online payment is not set up', 503);
  return env.razorpay;
};

const call = async <T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> => {
  const { keyId, keySecret } = config();
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = (await response.json().catch(() => ({}))) as T & {
    error?: { description?: string };
  };
  if (!response.ok) {
    throw new AppError(
      `Payment provider error: ${data.error?.description ?? response.statusText}`,
      502
    );
  }
  return data;
};

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  status: string;
}

export interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method: string;
  error_code?: string | null;
  error_description?: string | null;
}

export interface RazorpayRefund {
  id: string;
  amount: number;
  status: string;
}

/** A Razorpay order for an amount; payments are captured automatically. */
export const createRazorpayOrder = (
  amountPaise: number,
  receipt: string,
  notes: Record<string, string>
) =>
  call<RazorpayOrder>('POST', '/orders', {
    amount: amountPaise,
    currency: 'INR',
    receipt,
    notes,
    payment_capture: 1,
  });

export const fetchOrderPayments = async (orderId: string): Promise<RazorpayPayment[]> =>
  (await call<{ items: RazorpayPayment[] }>('GET', `/orders/${orderId}/payments`)).items ?? [];

// Razorpay returns at most 100 payments a page.
export const PAYMENTS_PAGE_SIZE = 100;

/** One page of the account's payments created between two times (newest first). */
export const listPayments = async (from: Date, to: Date, skip = 0): Promise<RazorpayPayment[]> => {
  const query = new URLSearchParams({
    from: String(Math.floor(from.getTime() / 1000)),
    to: String(Math.floor(to.getTime() / 1000)),
    count: String(PAYMENTS_PAGE_SIZE),
    skip: String(skip),
  });
  return (await call<{ items: RazorpayPayment[] }>('GET', `/payments?${query}`)).items ?? [];
};

/** Refunds a payment; leave the amount out for the full amount. */
export const refundPayment = (
  paymentId: string,
  amountPaise?: number,
  notes: Record<string, string> = {}
) =>
  call<RazorpayRefund>('POST', `/payments/${paymentId}/refund`, {
    ...(amountPaise ? { amount: amountPaise } : {}),
    notes,
  });

const safeEqual = (a: string, b: string) => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

/** The checkout's signature: HMAC-SHA256 of "<order id>|<payment id>" with the key secret. */
export const isValidPaymentSignature = (orderId: string, paymentId: string, signature: string) =>
  safeEqual(
    createHmac('sha256', config().keySecret).update(`${orderId}|${paymentId}`).digest('hex'),
    signature
  );

/** A webhook's signature: HMAC-SHA256 of the raw body with the webhook secret. */
export const isValidWebhookSignature = (rawBody: Buffer, signature: string): boolean => {
  const secret = env.razorpay?.webhookSecret;
  if (!secret) return false;
  return safeEqual(createHmac('sha256', secret).update(rawBody).digest('hex'), signature);
};
