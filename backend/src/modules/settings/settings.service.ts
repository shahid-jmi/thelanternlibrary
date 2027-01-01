import StoreSettings, {
  DEFAULT_SETTINGS,
  type DeliverySettings,
  type ReturnSettings,
  type StoreSettingsAttrs,
  type StoreSettingsLean,
} from './settings.model.js';
import type { UpdateSettingsInput } from './settings.validators.js';
import { razorpayEnabled } from '../payments/razorpay.client.js';
import { INTERNATIONAL_COUNTRIES, SHIPPING_ZONES, type ShippingZone } from '../orders/countries.js';
import { internationalUnavailable } from '../orders/delivery.js';
import env from '../../config/env.js';
import { contactEmailOf } from '../../common/constants/contact.js';

export type StoreSettingsDto = Omit<StoreSettingsAttrs, 'key'>;

export interface PublicSettingsDto {
  storeName: string;
  freeDeliveryThreshold: number | null;
  processingTime: string;
  localStates: string[];
  estimates: { local: string; domestic: string };
  // Express delivery per region (for the shipping policy page).
  express: DeliverySettings['express'];
  // Delivery abroad: the countries checkout offers (ISO codes), and each
  // zone's delivery time and free-delivery threshold.
  international: {
    enabled: boolean;
    countries: string[];
    zones: Record<
      ShippingZone,
      {
        enabled: boolean;
        estimate: string;
        freeDeliveryThreshold: number | null;
        // The cheapest delivery charge to the zone (one light item), for
        // "from ₹X" on the storefront. Checkout prices the actual order.
        startingRate: number;
      }
    >;
  };
  // For the contact and policy pages.
  contact: {
    businessName: string;
    address: string;
    phone: string;
    email: string | null;
    grievanceOfficer: string;
  };
  cod: { enabled: boolean; fee: number; maxOrderTotal: number | null; localOnly: boolean };
  returns: ReturnSettings;
  // Same as returns.windowDays; kept for pages built before returns settings.
  returnWindowDays: number;
  // Buying a gift card on the site: on only when the shop switched it on and
  // online payment is set up.
  giftCards: { sellOnline: boolean; minAmount: number; maxAmount: number };
  // Newsletter sign-ups (footer, checkout, account) are open; off, the shop
  // doesn't offer or mention it.
  newsletter: { enabled: boolean };
  // Pay on the site (Razorpay) at checkout. False while the keys are unset:
  // paying first is then unavailable.
  onlinePayments: boolean;
  // When something the policy pages quote last changed (ISO date), so their
  // "Last updated" date moves with it. null = not since the text was written.
  policiesChangedAt: string | null;
  // The shop is away until then (ISO), for the contact page. Only while it's
  // still ahead; null = replying as usual.
  awayUntil: string | null;
}

const toDto = (settings: StoreSettingsLean): StoreSettingsDto => ({
  store: settings.store,
  notificationEmail: settings.notificationEmail ?? null,
  delivery: {
    ...settings.delivery,
    express: settings.delivery.express ?? DEFAULT_SETTINGS.delivery.express,
  },
  inventory: settings.inventory,
  // Settings saved before these existed don't have them yet.
  cod: settings.cod ?? DEFAULT_SETTINGS.cod,
  cartReminders: settings.cartReminders ?? DEFAULT_SETTINGS.cartReminders,
  reviews: settings.reviews ?? DEFAULT_SETTINGS.reviews,
  legal: settings.legal ?? DEFAULT_SETTINGS.legal,
  giftWrap: settings.giftWrap ?? DEFAULT_SETTINGS.giftWrap,
  returns: settings.returns ?? DEFAULT_SETTINGS.returns,
  international: settings.international ?? DEFAULT_SETTINGS.international,
  giftCards: settings.giftCards ?? DEFAULT_SETTINGS.giftCards,
  // Saved before the switch existed: off, like a new shop.
  newsletter: settings.newsletter ?? DEFAULT_SETTINGS.newsletter,
  awayUntil: settings.awayUntil ?? null,
});

// Reads the stored settings (null until an admin saves them for the first
// time; callers fall back to the defaults, so a fresh database works).
// Without _id and __v: nothing here needs them, and the cache below copies
// what it hands out with structuredClone, which can't copy an ObjectId.
const readStored = () =>
  StoreSettings.findOne({ key: 'store' }, { _id: 0, __v: 0 }).lean<StoreSettingsLean>().exec();

// Nearly every catalog request needs the settings (the low-stock threshold),
// so each container keeps them for a short while instead of asking MongoDB
// every time. A save clears this container's copy at once; other containers
// pick it up within CACHE_MS. Off in tests, which write settings directly.
let cacheMs = env.nodeEnv === 'test' ? 0 : 30_000;
let cached: { stored: Promise<StoreSettingsLean | null>; until: number } | null = null;

/** Tests only: turn the cache on (ms > 0) or off (0), starting empty. */
export const setSettingsCacheMsForTests = (ms: number): void => {
  cacheMs = ms;
  cached = null;
};

const clearSettingsCache = (): void => {
  cached = null;
};

const findStored = async (): Promise<StoreSettingsLean | null> => {
  if (cacheMs <= 0) return readStored();
  let entry = cached;
  if (!entry || entry.until <= Date.now()) {
    const fresh = { stored: readStored(), until: Date.now() + cacheMs };
    entry = cached = fresh;
    // A failed read isn't kept: the next call asks again.
    fresh.stored.catch(() => {
      if (cached === fresh) cached = null;
    });
  }
  // Each caller gets its own copy, so nobody can change the cached one.
  return structuredClone(await entry.stored);
};

export const getSettings = async (): Promise<StoreSettingsDto> =>
  toDto((await findStored()) ?? DEFAULT_SETTINGS);

export const getPublicSettings = async (): Promise<PublicSettingsDto> => {
  const stored = await findStored();
  return {
    ...toPublic(toDto(stored ?? DEFAULT_SETTINGS)),
    policiesChangedAt: stored?.policiesChangedAt?.toISOString() ?? null,
    awayUntil:
      stored?.awayUntil && stored.awayUntil > new Date() ? stored.awayUntil.toISOString() : null,
  };
};

// What the shop tells customers (the policy and contact pages read this).
const toPublic = ({
  store,
  delivery,
  cod,
  legal,
  returns,
  international,
  giftCards,
  newsletter,
}: StoreSettingsDto): Omit<PublicSettingsDto, 'policiesChangedAt' | 'awayUntil'> => {
  return {
    storeName: store.name,
    freeDeliveryThreshold: delivery.freeDeliveryThreshold,
    processingTime: delivery.processingTime,
    localStates: delivery.localStates,
    estimates: { local: delivery.local.estimate, domestic: delivery.domestic.estimate },
    express: delivery.express,
    international: {
      enabled: international.enabled,
      countries: international.enabled
        ? INTERNATIONAL_COUNTRIES.filter(
            (code) => internationalUnavailable(code, international) === null
          )
        : [],
      zones: Object.fromEntries(
        SHIPPING_ZONES.map((key) => {
          const zone = international.zones[key];
          return [
            key,
            {
              enabled: zone.enabled,
              estimate: zone.estimate,
              freeDeliveryThreshold: zone.freeDeliveryThreshold,
              startingRate: Math.min(zone.rates.light, zone.rates.standard, zone.rates.heavy),
            },
          ];
        })
      ) as PublicSettingsDto['international']['zones'],
    },
    contact: {
      businessName: legal.businessName || store.name,
      address: store.address,
      phone: store.phone,
      email: contactEmailOf(store),
      grievanceOfficer: legal.grievanceOfficer,
    },
    cod,
    returns,
    returnWindowDays: returns.windowDays,
    onlinePayments: razorpayEnabled(),
    giftCards: { ...giftCards, sellOnline: giftCards.sellOnline && razorpayEnabled() },
    newsletter: { enabled: newsletter.enabled },
  };
};

// JSON with object keys sorted, so two views compare equal whatever order
// their keys were stored in.
const stableJson = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v
  );

export const updateSettings = async (payload: UpdateSettingsInput): Promise<StoreSettingsDto> => {
  // Compared against the stored settings, not a cached copy.
  const before = toDto((await readStored()) ?? DEFAULT_SETTINGS);
  // An older admin build sends delivery without express: keep what's saved.
  const express = payload.delivery.express ?? before.delivery.express;
  const updated = await StoreSettings.findOneAndUpdate(
    { key: 'store' },
    { ...payload, delivery: { ...payload.delivery, express }, key: 'store' },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  )
    .lean<StoreSettingsLean>()
    .exec();
  const after = toDto(updated!);
  // Only a change customers can see dates the policies; restocking alerts
  // or review moderation don't.
  if (stableJson(toPublic(before)) !== stableJson(toPublic(after))) {
    await StoreSettings.updateOne({ key: 'store' }, { policiesChangedAt: new Date() }).exec();
  }
  clearSettingsCache();
  return after;
};

export const getReturnSettings = async (): Promise<ReturnSettings> => (await getSettings()).returns;

export const getDefaultLowStockThreshold = async (): Promise<number> =>
  (await getSettings()).inventory.defaultLowStockThreshold;
