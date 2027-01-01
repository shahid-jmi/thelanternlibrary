import { SHIPPING_ZONES, type PublicSettings, type ShippingZone } from '@/app/api/types';
import { formatPrice } from '@/app/lib/format';

// The shop's policies, written to match how the site actually works (cancel
// before packing, a return window after delivery, delivery estimates and
// cash-on-delivery rules from the admin settings). English only: they're
// the binding text, and payment partners like Razorpay review them.
//
// Change the wording here; change the numbers in admin Settings.

/** When the wording below last changed. Bump it with any edit to the text. */
export const POLICY_TEXT_UPDATED = '2027-01-01';

/**
 * The policies' "Last updated" date: the later of the wording's date and the
 * last change to a setting they quote (return window, delivery times…), as
 * "24 December 2026" in India's time zone.
 */
export function policiesUpdated(settingsChangedAt?: string | null): string {
  const text = new Date(`${POLICY_TEXT_UPDATED}T00:00:00+05:30`);
  const settings = settingsChangedAt ? new Date(settingsChangedAt) : null;
  const latest = settings && !Number.isNaN(settings.getTime()) && settings > text ? settings : text;
  return latest.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

/** The privacy policy section on deleting data, for /privacy-policy#data-deletion. */
export const DATA_DELETION_ANCHOR = 'data-deletion';

/** The contents list's label. English like the policy text it lists. */
export const CONTENTS_LABEL = 'Contents';

/** A section's anchor: its own id, or one made from its heading ("Prices and payment" → "prices-and-payment"). */
export function sectionAnchor(section: PolicySection): string {
  return (
    section.id ??
    section.heading
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  );
}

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
  // Anchor for linking straight to the section (/privacy-policy#data-deletion).
  id?: string;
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
  returns: PublicSettings['returns'];
  express: PublicSettings['express'];
  international: PublicSettings['international'];
  // Newsletter sign-ups are on (admin Settings); off, the privacy policy
  // doesn't mention a newsletter.
  newsletter: boolean;
}

const ZONE_NAMES: Record<ShippingZone, string> = {
  neighbours: 'Neighbouring countries',
  middle_east: 'Gulf and Middle East',
  europe: 'Europe and UK',
  north_america: 'USA and Canada',
  rest_of_world: 'Rest of the world',
};

/** The zones open for orders, when the shop delivers abroad at all. */
const openZones = (f: PolicyFacts): ShippingZone[] =>
  f.international.enabled && f.international.countries.length > 0
    ? SHIPPING_ZONES.filter((zone) => f.international.zones[zone].enabled)
    : [];

function abroadSections(f: PolicyFacts) {
  if (openZones(f).length === 0) return [];
  return [
    {
      heading: 'Orders from outside India',
      paragraphs: [
        'Orders abroad are paid online at checkout; cash on delivery and express delivery are only available within India. Prices are in Indian rupees, and your card or bank converts them to your currency.',
        'Import duties, taxes and customs fees charged in your country are not included in our prices and are paid by you when the parcel arrives. We describe the contents truthfully on the customs form.',
        'Customs checks can add days to the delivery times above.',
      ],
    },
  ];
}

// Express delivery, region by region, only where the shop offers it.
function expressSection(f: PolicyFacts) {
  const bullets = [
    ...(f.express.local.enabled
      ? [
          `${joinStates(f.localStates)}: usually ${f.express.local.estimate} after dispatch, for ${formatPrice(f.express.local.surcharge)} more than standard delivery.`,
        ]
      : []),
    ...(f.express.domestic.enabled
      ? [
          `Rest of India: usually ${f.express.domestic.estimate} after dispatch, for ${formatPrice(f.express.domestic.surcharge)} more than standard delivery.`,
        ]
      : []),
  ];
  if (bullets.length === 0) return [];
  return [
    {
      heading: 'Express delivery',
      paragraphs: [
        'Where we offer it, you can choose express delivery at checkout. Express orders are packed and sent first. The express charge is added even when standard delivery is free.',
      ],
      bullets,
    },
  ];
}

// The Returns section follows the shop's returns settings, so the page never
// promises a return the order page won't let a customer ask for.
function returnsSection(returns: PolicyFacts['returns']) {
  const problemsBullet =
    'Damaged, wrong or not as described: we arrange the return at our cost and refund you in full, including delivery.';
  if (!returns.enabled) {
    return {
      heading: 'Returns',
      paragraphs: [
        'We do not take returns of items you no longer want. If your order arrives damaged, is the wrong item or is not as described, message us with photos and we will make it right.',
      ],
      bullets: [problemsBullet],
    };
  }
  return {
    heading: 'Returns',
    paragraphs: [
      returns.changeOfMind
        ? `You can ask to return an order within ${returns.windowDays} days of delivery, from your order page or by messaging us. Tell us what is wrong; a photo helps.`
        : `If your order arrives damaged, is the wrong item or is not as described, you can ask to return it within ${returns.windowDays} days of delivery, from your order page or by messaging us. A photo helps. We do not take returns of items you no longer want.`,
    ],
    bullets: [
      problemsBullet,
      ...(returns.changeOfMind
        ? [
            'Changed your mind: the item must be unused and in the condition you received it. Return postage is yours, and the original delivery charge is not refunded.',
          ]
        : []),
      'Personalized items can only be returned if they arrive damaged or with a mistake on our side.',
    ],
  };
}

// Where "your order page" is, for guests as well as account holders.
const ORDER_PAGE =
  'Your order page is in your account if you have one; if you ordered as a guest, it is the link in your order confirmation.';

// What happens after a return request, so nobody posts a parcel into the blue.
function sendingReturnSection(returns: PolicyFacts['returns']): PolicySection {
  return {
    heading: 'Sending a return',
    paragraphs: [
      'Please don’t send anything back until we have approved your request. Once we approve it, we contact you with the address to send it to. If the problem was ours (damaged, wrong or not as described), we arrange the return at our cost.',
    ],
    bullets: [
      'Pack the item the way it came, with everything that came with it, so it isn’t damaged on the way back.',
      ...(returns.enabled && returns.changeOfMind
        ? [
            'If you are paying the return postage, use a tracked service and keep the receipt until your refund arrives.',
          ]
        : []),
      'Your refund is made once the item reaches us (see Refunds below).',
    ],
  };
}

// Fixed rules the refund policy and its summary card both quote.
export const REFUND_BUSINESS_DAYS = 7;
export const DAMAGE_REPORT_HOURS = 48;

// TODO(client): placeholders until agreed with the client. How long past the
// delivery estimate (or with no tracking movement) a parcel counts as lost,
// in business days, within India and abroad; and what the shop does then
// (the "Lost or delayed parcels" section below promises a replacement, or a
// full refund when the item is out of stock).
export const LOST_PARCEL_DAYS_INDIA = 7;
export const LOST_PARCEL_DAYS_ABROAD = 15;

// The response times the Consumer Protection (E-Commerce) Rules, 2020 set
// for a grievance officer. Shown on the terms, privacy and contact pages.
export const GRIEVANCE_TIMES =
  'We acknowledge every complaint within 48 hours and resolve it within one month of receiving it.';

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
    returns: settings?.returns ?? {
      enabled: true,
      changeOfMind: true,
      windowDays: settings?.returnWindowDays ?? 7,
    },
    international: settings?.international ?? {
      enabled: false,
      countries: [],
      zones: {
        neighbours: { enabled: false, estimate: '', freeDeliveryThreshold: null },
        middle_east: { enabled: false, estimate: '', freeDeliveryThreshold: null },
        europe: { enabled: false, estimate: '', freeDeliveryThreshold: null },
        north_america: { enabled: false, estimate: '', freeDeliveryThreshold: null },
        rest_of_world: { enabled: false, estimate: '', freeDeliveryThreshold: null },
      },
    },
    express: settings?.express ?? {
      local: { enabled: false, surcharge: 0, estimate: '' },
      domestic: { enabled: false, surcharge: 0, estimate: '' },
    },
    newsletter: settings?.newsletter?.enabled ?? false,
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
            'Placing an order is an offer to buy. We confirm it by email (or by phone if you gave no email); until then we may decline it, for example if an item is out of stock or a price was shown in error.',
            'Many of our books and keepsakes are one of a kind or in very small numbers. If something sells out after you order, we will tell you and refund anything you have paid for it.',
          ],
        },
        {
          heading: 'Prices and payment',
          paragraphs: [
            'Prices are in Indian Rupees (₹) and include any taxes that apply. Delivery is charged separately and shown at checkout before you order.',
            'You pay online through our payment partner (UPI, card, net banking or wallet) before we ship or, where offered, in cash on delivery.',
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
          heading: 'Gift cards',
          paragraphs: [
            'A gift card can be spent on this site, across several orders, until its balance runs out. It is valid for one year from when it is issued, unless the card shows a different date; any balance left after that can no longer be used.',
            'Gift cards cannot be returned, refunded or exchanged for cash once issued. Anyone with the code can spend it, so keep it as you would cash: we cannot restore a balance someone else has spent.',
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
            'We take care to describe items accurately; colours and finishes may vary slightly from photos, especially for handmade keepsakes. Our liability for any order is limited to the amount you paid for it. Nothing in these terms limits your rights under Indian consumer law.',
          ],
        },
        {
          heading: 'Complaints',
          paragraphs: [
            `If something has gone wrong, please ${contactLine(f)}.${
              f.grievanceOfficer
                ? ` If we haven’t put it right, you can take it to our grievance officer, ${f.grievanceOfficer}, on the same email or phone.`
                : ''
            }`,
            GRIEVANCE_TIMES,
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
            'If you sign up for a Chai Khana gathering: your name, WhatsApp number and number of seats, and your email and note if you add them. We use these only for that gathering (to confirm your place, remind you and tell you of any change) and delete them when we take the gathering off the site, or sooner if you ask.',
            'If you sign in with Google or Facebook: your name and email from that account. We never see your password there.',
          ],
        },
        {
          heading: 'Payments',
          paragraphs: [
            'Online payments are handled by our payment partner. We never see or store your card, UPI PIN or bank login. For cash on delivery we keep only a note of how and when you paid.',
          ],
        },
        {
          heading: 'Emails we send',
          bullets: [
            'About your orders: confirmation, payment, shipping, delivery, cancellations and returns.',
            'About your account: email confirmation and password resets.',
            '“Back in stock” emails you asked for, and at most one reminder about items left in your cart (switch this off any time in your account).',
            ...(f.newsletter
              ? [
                  'Our newsletter (new arrivals, gatherings and offers), only if you sign up. Every newsletter has an unsubscribe link, and you can switch it off in your account.',
                ]
              : []),
          ],
        },
        {
          heading: 'Who else handles your data',
          paragraphs: [
            `Only the services that run the shop: website and database hosting, image storage, email delivery${f.newsletter ? ' (including the mailing service that sends our newsletter, if you signed up)' : ''}, our payment partner, the courier who delivers your parcel (name, phone and address only), and WhatsApp, when we message you there about an order or a gathering. We do not sell your data or share it for advertising.`,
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
            'Order records are kept for as long as tax and accounting law requires. Account details are kept until you delete your account, or ask us to.',
          ],
        },
        {
          heading: 'Your rights',
          paragraphs: [
            `You can ask to see the personal data we hold about you, correct it, or delete your account. Write to ${f.email}; we reply within 30 days. You can also delete your account yourself, from Account → Security.`,
          ],
        },
        {
          // Meta's "Data Deletion Instructions URL" for Facebook sign-in points here.
          id: DATA_DELETION_ANCHOR,
          heading: 'Deleting your data (including Facebook sign-in)',
          paragraphs: [
            'If you sign in with Facebook, we receive your name, your email address and a Facebook user ID that only works with our shop. We use them only to sign you in and to contact you about your orders.',
          ],
          bullets: [
            `To stop Facebook sharing your details with us: on Facebook, go to Settings & privacy → Settings → Apps and websites, find ${f.storeName} and remove it.`,
            'To delete your account yourself: sign in, open Account → Security and choose “Delete my account”. It is deleted straight away and we email you to confirm. Orders still on their way need to be delivered or cancelled first.',
            `Or, to have us delete your data: email ${f.email} from the address on your account, with the subject “Delete my data”. Within 30 days we delete your account, saved addresses, cart, wishlist and your Facebook or Google sign-in link, and email you to confirm.`,
            'We keep order records (what was bought, the amount paid and the delivery address) for as long as tax and accounting law requires, even after your account is deleted. Reviews you wrote stay up under your first name and last initial, unless you choose to delete them too when deleting your account, or ask us to.',
          ],
        },
        {
          heading: 'Grievances',
          paragraphs: [
            f.grievanceOfficer
              ? `Our grievance officer is ${f.grievanceOfficer}. You can reach them by email at ${f.email}${f.phone ? ` or on ${f.phone}` : ''}.`
              : `For any complaint about your data, write to ${f.email}${f.phone ? ` or call ${f.phone}` : ''}.`,
            GRIEVANCE_TIMES,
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
            'You can cancel until we start packing your order: from your order page, or by messaging us. If you have already paid, we refund you in full.',
            ORDER_PAGE,
            'Once an order is packed or shipped it can no longer be cancelled, but you may be able to return it.',
          ],
        },
        returnsSection(f.returns),
        sendingReturnSection(f.returns),
        {
          heading: 'Damage in transit',
          paragraphs: [
            `If a parcel arrives damaged, please tell us within ${DAMAGE_REPORT_HOURS} hours with photos of the parcel and the item, so we can claim it with the courier and make it right for you.`,
          ],
        },
        {
          heading: 'Refunds',
          paragraphs: [
            `Refunds are made within ${REFUND_BUSINESS_DAYS} business days of a cancellation, or of the returned item reaching us.`,
            'Online payments are refunded to the original card, UPI or bank account; your bank may take a few more days to show it. Cash on delivery payments are refunded by UPI or bank transfer to an account you give us.',
            ...(cod && f.cod.fee > 0
              ? [
                  'The cash-on-delivery fee is refunded only when the return is due to our mistake or damage in transit.',
                ]
              : []),
            'If you paid for all or part of an order with a gift card, that amount goes back on the gift card, not to your bank or in cash.',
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
            openZones(f).length > 0
              ? 'We deliver across India and to many countries abroad; checkout lists the countries we deliver to. If yours is not listed, please message us before ordering.'
              : 'We currently deliver across India. For delivery outside India, please message us before ordering.',
          ],
        },
        {
          heading: 'When it ships',
          paragraphs: [
            `${f.processingTime}, once your order is confirmed (and paid, unless you chose cash on delivery). Festivals and public holidays can add a day.`,
          ],
        },
        {
          heading: 'Delivery times',
          bullets: [
            `${joinStates(f.localStates)}: usually ${f.localEstimate} after dispatch.`,
            `Rest of India: usually ${f.domesticEstimate} after dispatch.`,
            ...openZones(f)
              .filter((zone) => f.international.zones[zone].estimate)
              .map(
                (zone) =>
                  `${ZONE_NAMES[zone]}: usually ${f.international.zones[zone].estimate} after dispatch.`
              ),
          ],
          paragraphs: [
            'These are estimates from our couriers; remote areas, weather and holidays can add time.',
          ],
        },
        ...expressSection(f),
        {
          heading: 'Delivery charges',
          paragraphs: [
            'Delivery is charged by region and parcel size, and shown at checkout before you order.',
            ...(f.freeDeliveryThreshold !== null
              ? [`Delivery is free on orders of ${formatPrice(f.freeDeliveryThreshold)} or more.`]
              : []),
            ...(cod ? [cod] : []),
          ],
          bullets: openZones(f).map((zone) => {
            const { freeDeliveryThreshold: threshold, startingRate } = f.international.zones[zone];
            // The zone's cheapest charge, as the Delivery abroad page shows it.
            const from = startingRate !== undefined ? ` from ${formatPrice(startingRate)}` : '';
            return threshold === null
              ? `${ZONE_NAMES[zone]}: charged by parcel size${from}, shown at checkout.`
              : `${ZONE_NAMES[zone]}: free on orders of ${formatPrice(threshold)} or more; otherwise charged by parcel size${from}, shown at checkout.`;
          }),
        },
        {
          heading: 'Packing',
          paragraphs: [
            'Books are wrapped and sent in a sturdy box, never a plain envelope. Fragile keepsakes are bubble-wrapped and boxed with padding around them.',
            'If your order is a gift (you added a gift note or gift wrap), we leave the price out of the parcel.',
          ],
        },
        ...abroadSections(f),
        {
          heading: 'Tracking',
          paragraphs: [
            'When your order ships we email you the courier and tracking number, and it appears on your order page.',
          ],
        },
        {
          heading: 'Changing your address',
          paragraphs: [
            `If you spot a mistake in the address or phone number, ${contactLine(f)} as soon as you can. We can change it until your order is packed. Once it has shipped the courier may not be able to redirect it, and any charge they make for doing so is added to your order.`,
          ],
        },
        {
          heading: 'Failed deliveries',
          paragraphs: [
            'Please make sure the address and phone number are right; the courier may call before delivering. If a parcel comes back to us because no one could receive it, we will contact you to send it again; the extra delivery may be charged.',
          ],
        },
        {
          heading: 'When an order counts as delivered',
          paragraphs: [
            `An order is delivered when the courier's tracking shows it delivered to the address given at checkout. If tracking says delivered but you don't have it, check with neighbours and anyone at the address, then tell us within ${DAMAGE_REPORT_HOURS} hours and we will take it up with the courier.`,
          ],
        },
        {
          heading: 'Lost or delayed parcels',
          paragraphs: [
            `If your parcel hasn't arrived ${LOST_PARCEL_DAYS_INDIA} business days after the end of its delivery estimate (${LOST_PARCEL_DAYS_ABROAD} business days for orders abroad), or its tracking has stopped moving for that long, tell us and we will chase the courier.`,
            "If the courier confirms the parcel is lost, we send a replacement at no cost to you; if an item is no longer in stock, we refund it in full, including its share of delivery. Delays caused by customs, strikes, weather or public holidays aren't losses, but we will still help you follow them up.",
          ],
        },
        {
          heading: 'Damaged parcels',
          paragraphs: [
            `If the parcel looks damaged when it arrives, photograph it before opening it if you can. If anything inside arrives damaged, tell us within ${DAMAGE_REPORT_HOURS} hours with photos of the item and its packaging and we will make it right. See our refund policy for details.`,
          ],
        },
        {
          heading: 'Questions',
          paragraphs: [`For anything about delivery, ${contactLine(f)}.`],
        },
      ],
    },
  };
}
