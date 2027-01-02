import type { PaymentProof, PaymentSession } from '@/app/api/types';

// Razorpay's hosted checkout (a popup over the page). Loaded only on the
// checkout page or when a customer pays, never on other pages.
const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

interface RazorpayInstance {
  open: () => void;
  on: (
    event: 'payment.failed',
    handler: (response: { error?: { description?: string } }) => void
  ) => void;
}
type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

// A phone on a weak connection can leave the request hanging with neither
// load nor error firing: give up after this long instead of spinning forever.
const LOAD_TIMEOUT_MS = 20_000;

let loading: Promise<RazorpayConstructor> | null = null;

const loadedConstructor = (): RazorpayConstructor | undefined =>
  (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;

const loadCheckout = (): Promise<RazorpayConstructor> => {
  const existing = loadedConstructor();
  if (existing) return Promise.resolve(existing);
  loading ??= new Promise<RazorpayConstructor>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    // Any failure forgets this attempt and removes the tag, so "Try paying
    // again" fetches the script afresh rather than reusing the failure.
    const fail = () => {
      window.clearTimeout(timer);
      script.remove();
      loading = null;
      reject(new Error('Payment window could not load. Check your connection and try again.'));
    };
    const timer = window.setTimeout(fail, LOAD_TIMEOUT_MS);
    script.onload = () => {
      const loaded = loadedConstructor();
      if (!loaded) return fail();
      window.clearTimeout(timer);
      resolve(loaded);
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
};

/**
 * Starts fetching Razorpay's script ahead of the click, so the window opens
 * at once when the customer pays. Failures are ignored here: paying retries.
 */
export const preloadRazorpay = (): void => {
  loadCheckout().catch(() => undefined);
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
