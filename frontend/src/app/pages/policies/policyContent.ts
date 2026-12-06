import type { PublicSettings } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';

// The shop's policies, written to match how the site actually works (cancel
// before packing, a return window after delivery, delivery estimates and
// cash-on-delivery rules from the admin settings). English only: they're
// the binding text, and payment partners like Razorpay review them.
//
// Change the wording here; change the numbers in admin Settings.

export const POLICIES_UPDATED = '6 December 2026';

export const POLICY_KEYS = ['terms', 'privacy', 'refunds', 'shipping'] as const;
export type PolicyKey = (typeof POLICY_KEYS)[number];

/** Each policy's address on the site (/terms, /privacy-policy, …). */
export const POLICY_PATHS: Record<PolicyKey, string> = {
  terms: 'terms',
  privacy: 'privacy-policy',
  refunds: 'refund-policy',
  shipping: 'shipping-policy',
};

export interface PolicySection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface Policy {
  intro: string;
  sections: PolicySection[];
}

/** The facts the policies quote, from public settings (with safe fallbacks). */
export interface PolicyFacts {
  storeName: string;
  businessName: string;
  email: string;
  phone: string;
  address: string;
  grievanceOfficer: string;
  processingTime: string;
  localStates: string[];
  localEstimate: string;
  domesticEstimate: string;
  freeDeliveryThreshold: number | null;
  cod: PublicSettings['cod'];
  returnWindowDays: number;
}

export function policyFacts(
  settings: PublicSettings | undefined,
  fallback: { email: string; phone: string; location: string }
): PolicyFacts {
  const storeName = settings?.storeName || 'The Lantern Library';
  return {
    storeName,
    businessName: settings?.contact.businessName || storeName,
    email: settings?.contact.email || fallback.email,
    phone: settings?.contact.phone || fallback.phone,
    address: settings?.contact.address || fallback.location,
    grievanceOfficer: settings?.contact.grievanceOfficer ?? '',
    processingTime: settings?.processingTime || 'Ships within 1–2 business days',
    localStates: settings?.localStates ?? ['Jammu and Kashmir', 'Ladakh'],
    localEstimate: settings?.estimates.local || '2–4 business days',
    domesticEstimate: settings?.estimates.domestic || '5–8 business days',
    freeDeliveryThreshold: settings?.freeDeliveryThreshold ?? null,
    cod: settings?.cod ?? { enabled: false, fee: 0, maxOrderTotal: null, localOnly: true },
    returnWindowDays: settings?.returnWindowDays ?? 7,
  };
}

const joinStates = (states: string[]) =>
  states.length <= 1
    ? (states[0] ?? '')
    : `${states.slice(0, -1).join(', ')} and ${states[states.length - 1]}`;

const contactLine = (f: PolicyFacts) =>
  [`email ${f.email}`, f.phone && `call or WhatsApp ${f.phone}`].filter(Boolean).join(', or ');

const codSummary = (f: PolicyFacts): string | null => {
  if (!f.cod.enabled) return null;
  const where = f.cod.localOnly ? ` for deliveries in ${joinStates(f.localStates)}` : '';
  const limit =
    f.cod.maxOrderTotal !== null ? ` on orders up to ${formatPrice(f.cod.maxOrderTotal)}` : '';
  const fee = f.cod.fee > 0 ? `, for a fee of ${formatPrice(f.cod.fee)}` : '';
  return `Cash on delivery is available${where}${limit}${fee}. Please keep the exact amount ready for the courier.`;
};

export function buildPolicies(f: PolicyFacts): Record<PolicyKey, Policy> {
  const cod = codSummary(f);

  return {
    terms: {
      intro: `These terms apply when you browse or buy from ${f.storeName} (run by ${f.businessName}, ${f.address}). By placing an order you agree to them.`,
      sections: [
        {
          heading: 'Orders',
          paragraphs: [
            'Placing an order is an offer to buy. We confirm it by email or WhatsApp; until then we may decline it, for example if an item is out of stock or a price was shown in error.',
            'Many of our books and keepsakes are one of a kind or in very small numbers. If something sells out after you order, we will tell you and refund anything you have paid for it.',
          ],
        },
        {
          heading: 'Prices and payment',
          paragraphs: [
            'Prices are in Indian Rupees (₹) and include any taxes that apply. Delivery is charged separately and shown at checkout before you order.',
            'You can pay before we ship (we confirm UPI or bank transfer with you on WhatsApp) or, where offered, online through our payment partner.',
            ...(cod ? [cod] : []),
            'Discount codes are subject to their own conditions (dates, minimum order, one use per customer) and cannot be exchanged for cash.',
          ],
        },
        {
          heading: 'Personalized items',
          paragraphs: [
            'Some items can carry a message you write. We reproduce it as you entered it, so please check spelling before ordering. Messages that are offensive or infringe on others can be refused, with a full refund.',
          ],
        },
        {
          heading: 'Your account',
          paragraphs: [
            'Keep your password private; you are responsible for orders placed from your account. Tell us at once if you think someone else has used it.',
          ],
        },
        {
          heading: 'Reviews',
          paragraphs: [
            'Only customers whose order was delivered can review an item. Reviews must be honest and about the item; we may hide reviews that are abusive, off-topic or share personal details.',
          ],
        },
        {
          heading: 'Content',
          paragraphs: [
            `The photographs, text and design of this site belong to ${f.storeName} or are used with permission. Please don't copy them for commercial use without asking.`,
          ],
        },
        {
          heading: 'Liability',
          paragraphs: [
            'We take care to describe items accurately, but old and second-hand books show their age. Our liability for any order is limited to the amount you paid for it. Nothing in these terms limits your rights under Indian consumer law.',
          ],
        },
        {
          heading: 'Governing law',
          paragraphs: [
            'These terms are governed by the laws of India. Any dispute is subject to the courts at Srinagar, Jammu and Kashmir.',
          ],
        },
        {
          heading: 'Changes',
          paragraphs: [
            'We may update these terms. The version shown here, with its date, applies to orders placed from that date.',
          ],
        },
      ],
    },

    privacy: {
      intro: `This explains what ${f.storeName} collects about you, why, and what you can ask us to do with it. We follow India's Digital Personal Data Protection Act, 2023.`,
      sections: [
        {
          heading: 'What we collect',
          bullets: [
            'Your name, phone number, email and delivery address, to deliver your order and keep you updated.',
            'Your order history, saved addresses, cart and wishlist, if you create an account.',
            'Reviews you write and the name we show with them (first name and last initial).',
            'If you sign in with Google or Facebook: your name and email from that account. We never see your password there.',
          ],
        },
        {
          heading: 'Payments',
          paragraphs: [
            'Online payments are handled by our payment partner. We never see or store your card, UPI PIN or bank login. For payments arranged on WhatsApp we keep only a note of how and when you paid.',
          ],
        },
        {
          heading: 'Emails we send',
          bullets: [
            'About your orders: confirmation, payment, shipping, delivery, cancellations and returns.',
            'About your account: email confirmation and password resets.',
            '“Back in stock” emails you asked for, and at most one reminder about items left in your cart (switch this off any time in your account).',
            'Our newsletter (new arrivals, gatherings and offers), only if you sign up. Every newsletter has an unsubscribe link, and you can switch it off in your account.',
          ],
        },
        {
          heading: 'Who else handles your data',
          paragraphs: [
            'Only the services that run the shop: website and database hosting, image storage, email delivery (including the mailing service that sends our newsletter, if you signed up), our payment partner, and the courier who delivers your parcel (name, phone and address only). We do not sell your data or share it for advertising.',
          ],
        },
        {
          heading: 'Cookies and storage',
          paragraphs: [
            'We keep a few things in your browser so the site works: your cart, wishlist, light/dark preference and, if you sign in, a sign-in token. We don’t use advertising or tracking cookies.',
          ],
        },
        {
          heading: 'How long we keep it',
          paragraphs: [
            'Order records are kept for as long as tax and accounting law requires. Account details are kept until you ask us to delete your account.',
          ],
        },
        {
          heading: 'Your rights',
          paragraphs: [
            `You can ask to see the personal data we hold about you, correct it, or delete your account. Write to ${f.email}; we reply within 30 days.`,
          ],
        },
        {
          heading: 'Grievances',
          paragraphs: [
            f.grievanceOfficer
              ? `Our grievance officer is ${f.grievanceOfficer}. You can reach them by email at ${f.email}${f.phone ? ` or on ${f.phone}` : ''}.`
              : `For any complaint about your data, write to ${f.email}${f.phone ? ` or call ${f.phone}` : ''}.`,
          ],
        },
      ],
    },

    refunds: {
      intro: `How cancellations, returns and refunds work at ${f.storeName}.`,
      sections: [
        {
          heading: 'Cancelling an order',
          paragraphs: [
            'You can cancel until we start packing your order: from the order page in your account, or by messaging us. If you have already paid, we refund you in full.',
            'Once an order is packed or shipped it can no longer be cancelled, but you may be able to return it.',
          ],
        },
        {
          heading: 'Returns',
          paragraphs: [
            `You can ask to return an order within ${f.returnWindowDays} days of delivery, from the order page in your account or by messaging us. Tell us what is wrong; a photo helps.`,
          ],
          bullets: [
            'Damaged, wrong or not as described: we arrange the return at our cost and refund you in full, including delivery.',
            'Changed your mind: the item must be unused and in the condition you received it. Return postage is yours, and the original delivery charge is not refunded.',
            'Personalized items can only be returned if they arrive damaged or with a mistake on our side.',
          ],
        },
        {
          heading: 'Damage in transit',
          paragraphs: [
            'If a parcel arrives damaged, please tell us within 48 hours with photos of the parcel and the item, so we can claim it with the courier and make it right for you.',
          ],
        },
        {
          heading: 'Refunds',
          paragraphs: [
            'Refunds are made within 7 business days of a cancellation, or of the returned item reaching us.',
            'Online payments are refunded to the original card, UPI or bank account; your bank may take a few more days to show it. Payments made by UPI or bank transfer, and cash on delivery, are refunded by UPI or bank transfer to an account you give us.',
            ...(cod && f.cod.fee > 0
              ? [
                  'The cash-on-delivery fee is refunded only when the return is due to our mistake or damage in transit.',
                ]
              : []),
            'Discounts from coupon codes are not paid out as cash.',
          ],
        },
        {
          heading: 'Questions',
          paragraphs: [`For anything about a cancellation or refund, ${contactLine(f)}.`],
        },
      ],
    },

    shipping: {
      intro: `Where and how ${f.storeName} delivers.`,
      sections: [
        {
          heading: 'Where we deliver',
          paragraphs: [
            'We currently deliver across India. For delivery outside India, please message us before ordering.',
          ],
        },
        {
          heading: 'When it ships',
          paragraphs: [
            `${f.processingTime}, once your order is confirmed (and paid, unless you chose cash on delivery). Gathering weeks and festivals can add a day.`,
          ],
        },
        {
          heading: 'Delivery times',
          bullets: [
            `${joinStates(f.localStates)}: usually ${f.localEstimate} after dispatch.`,
            `Rest of India: usually ${f.domesticEstimate} after dispatch.`,
          ],
          paragraphs: [
            'These are estimates from our couriers; remote areas, weather and holidays can add time.',
          ],
        },
        {
          heading: 'Delivery charges',
          paragraphs: [
            'Delivery is charged by region and parcel size, and shown at checkout before you order.',
            ...(f.freeDeliveryThreshold !== null
              ? [`Delivery is free on orders of ${formatPrice(f.freeDeliveryThreshold)} or more.`]
              : []),
            ...(cod ? [cod] : []),
          ],
        },
        {
          heading: 'Tracking',
          paragraphs: [
            'When your order ships we email you the courier and tracking number, and it appears on your order page if you have an account.',
          ],
        },
        {
          heading: 'Failed deliveries',
          paragraphs: [
            'Please make sure the address and phone number are right; the courier may call before delivering. If a parcel comes back to us because no one could receive it, we will contact you to send it again; the extra delivery may be charged.',
          ],
        },
        {
          heading: 'Damaged parcels',
          paragraphs: [
            'If your parcel arrives damaged, tell us within 48 hours with photos and we will make it right. See our refund policy for details.',
          ],
        },
      ],
    },
  };
}
