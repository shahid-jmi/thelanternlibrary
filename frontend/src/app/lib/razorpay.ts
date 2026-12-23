import type { PaymentProof, PaymentSession } from '@/app/api/types';

// Razorpay's hosted checkout (a popup over the page). Loaded only when a
// customer pays, never on page load.
const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

interface RazorpayInstance {
  open: () => void;
  on: (
    event: 'payment.failed',
    handler: (response: { error?: { description?: string } }) => void
  ) => void;
}
type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

let loading: Promise<RazorpayConstructor> | null = null;

const loadCheckout = (): Promise<RazorpayConstructor> => {
  const existing = (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
  if (existing) return Promise.resolve(existing);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const loaded = (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
      if (loaded) resolve(loaded);
      else reject(new Error('Payment window could not load'));
    };
    script.onerror = () => {
      loading = null;
      reject(new Error('Payment window could not load. Check your connection and try again.'));
    };
    document.head.appendChild(script);
  });
  return loading;
};

export class PaymentDismissed extends Error {
  constructor() {
    super('Payment was not completed');
    this.name = 'PaymentDismissed';
  }
}

/**
 * Opens Razorpay's checkout for an order. Resolves with the signed proof when
 * the customer pays; rejects with PaymentDismissed if they close it.
 */
export async function payWithRazorpay(
  session: PaymentSession,
  theme = '#7a2418'
): Promise<PaymentProof> {
  const Razorpay = await loadCheckout();
  return new Promise((resolve, reject) => {
    const checkout = new Razorpay({
      key: session.keyId,
      order_id: session.razorpayOrderId,
      amount: session.amount,
      currency: session.currency,
      name: session.name,
      description: session.description,
      prefill: session.prefill,
      theme: { color: theme },
      handler: (response: PaymentProof) => resolve(response),
      modal: { ondismiss: () => reject(new PaymentDismissed()) },
    });
    // A failed attempt keeps the popup open so the customer can try another
    // way; only closing it ends things here.
    checkout.open();
  });
}
