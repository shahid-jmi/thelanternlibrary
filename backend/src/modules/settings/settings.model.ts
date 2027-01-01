import mongoose, { Schema } from 'mongoose';
import type { ShippingClass } from '../../common/constants/catalog.js';
import {
  DEFAULT_BLOCKED_COUNTRIES,
  SHIPPING_ZONES,
  type ShippingZone,
} from '../orders/countries.js';

export type ClassRates = Record<ShippingClass, number>;

export interface DeliveryRegion {
  // Charge for a parcel whose heaviest item is of this class.
  rates: ClassRates;
  // Items covered by the base rate before extraItemCharge applies.
  itemsIncluded: number;
  extraItemCharge: number;
  // Shown to customers, e.g. "2–4 business days".
  estimate: string;
}

// Faster delivery for an extra charge, offered region by region.
export interface ExpressOption {
  enabled: boolean;
  // Added on top of the standard delivery charge (which may be free).
  surcharge: number;
  // Shown to customers, e.g. "1–2 business days".
  estimate: string;
}

export interface DeliverySettings {
  // States billed at the "local" rate; everything else is "domestic".
  localStates: string[];
  local: DeliveryRegion;
  domestic: DeliveryRegion;
  // null = no free delivery.
  freeDeliveryThreshold: number | null;
  // Shown to customers, e.g. "Ships within 1–2 business days".
  processingTime: string;
  express: { local: ExpressOption; domestic: ExpressOption };
}

// Delivery abroad, priced by zone (see orders/countries.ts for the countries
// in each). Paid online only: no cash on delivery or express.
export interface ZoneSettings extends DeliveryRegion {
  enabled: boolean;
  // Free delivery to this zone at or above this (₹). null = never free.
  freeDeliveryThreshold: number | null;
}

export interface InternationalSettings {
  enabled: boolean;
  zones: Record<ShippingZone, ZoneSettings>;
  // Countries not delivered to even when their zone is on (ISO codes).
  blockedCountries: string[];
}

export interface StoreDetails {
  name: string;
  address: string;
  phone: string;
  email: string | null;
}

export interface CodSettings {
  enabled: boolean;
  // Added to the order total when the customer picks cash on delivery.
  fee: number;
  // Largest order total COD is offered for. null = any.
  maxOrderTotal: number | null;
  // Only offer COD in the local states (where the shop's courier is trusted).
  localOnly: boolean;
}

export interface CartReminderSettings {
  enabled: boolean;
  // How long a signed-in cart sits untouched before the one reminder email.
  delayHours: number;
}

// Which returns customers can request from their order page. The refund
// policy page follows these too.
export interface ReturnSettings {
  // Off: no return requests from the site; customers message the shop instead.
  enabled: boolean;
  // Also accept "changed my mind" returns (unused items; customer pays postage).
  // Off: only damaged, wrong or not-as-described items.
  changeOfMind: boolean;
  // Days after delivery a return can be requested.
  windowDays: number;
}

// Gift cards bought on the site (paid online). The shop can always issue
// cards from the admin as well.
export interface GiftCardSaleSettings {
  sellOnline: boolean;
  // The amounts a customer can choose, in rupees.
  minAmount: number;
  maxAmount: number;
}

// Shown on the policy and contact pages. Blank = use the store name / leave
// the line out.
export interface LegalDetails {
  // The registered business or owner's name, if different from the store name.
  businessName: string;
  // The person customers can escalate complaints to (Consumer Protection
  // (E-Commerce) Rules, 2020). Contacted through the store email/phone.
  grievanceOfficer: string;
}

export interface StoreSettingsAttrs {
  key: 'store';
  store: StoreDetails;
  // Where new-order alerts go. null = no alert email.
  notificationEmail: string | null;
  delivery: DeliverySettings;
  inventory: { defaultLowStockThreshold: number };
  cod: CodSettings;
  cartReminders: CartReminderSettings;
  // Hold new and edited reviews until an admin approves them.
  reviews: { requireApproval: boolean };
  legal: LegalDetails;
  // Optional paid gift wrapping at checkout. (A gift note is always free.)
  giftWrap: { enabled: boolean; fee: number };
  returns: ReturnSettings;
  international: InternationalSettings;
  giftCards: GiftCardSaleSettings;
  // Off: no newsletter sign-ups anywhere (footer, checkout, account), and
  // the shop doesn't mention it. Unsubscribe links always work.
  newsletter: { enabled: boolean };
  // When something the policy pages quote (return window, delivery times,
  // COD rules, contact details…) last changed. Set by the service, not the
  // admin form; null until the first such change.
  policiesChangedAt?: Date | null;
  // The shop is away (holiday, travel) until this time: the contact page
  // says replies wait until then. null = replying as usual.
  awayUntil?: Date | null;
}

export interface StoreSettingsLean extends StoreSettingsAttrs {
  updatedAt?: Date;
}

// Placeholder rates (₹) until the shop has courier quotes. ₹4,500 is about $50.
const zone = (
  light: number,
  standard: number,
  heavy: number,
  extraItemCharge: number,
  estimate: string
): ZoneSettings => ({
  enabled: true,
  rates: { light, standard, heavy },
  itemsIncluded: 1,
  extraItemCharge,
  estimate,
  freeDeliveryThreshold: 4500,
});

export const DEFAULT_INTERNATIONAL: InternationalSettings = {
  enabled: false,
  zones: {
    neighbours: zone(500, 700, 1100, 200, '7–12 business days'),
    middle_east: zone(900, 1400, 2200, 350, '7–12 business days'),
    europe: zone(1400, 2000, 3200, 500, '10–15 business days'),
    north_america: zone(1600, 2400, 3800, 600, '10–15 business days'),
    rest_of_world: zone(1500, 2200, 3500, 550, '10–20 business days'),
  },
  blockedCountries: DEFAULT_BLOCKED_COUNTRIES,
};

// Placeholder values until the shop sets real ones from the admin panel.
export const DEFAULT_SETTINGS: StoreSettingsAttrs = {
  key: 'store',
  store: {
    name: 'The Lantern Library',
    address: 'Srinagar, Kashmir',
    phone: '',
    email: null,
  },
  notificationEmail: null,
  delivery: {
    localStates: ['Jammu and Kashmir', 'Ladakh'],
    local: {
      rates: { light: 40, standard: 50, heavy: 90 },
      itemsIncluded: 2,
      extraItemCharge: 20,
      estimate: '2–4 business days',
    },
    domestic: {
      rates: { light: 60, standard: 90, heavy: 150 },
      itemsIncluded: 2,
      extraItemCharge: 20,
      estimate: '5–8 business days',
    },
    freeDeliveryThreshold: 1500,
    processingTime: 'Ships within 1–2 business days',
    express: {
      local: { enabled: false, surcharge: 60, estimate: '1–2 business days' },
      domestic: { enabled: false, surcharge: 120, estimate: '2–4 business days' },
    },
  },
  inventory: { defaultLowStockThreshold: 2 },
  cod: { enabled: false, fee: 40, maxOrderTotal: 3000, localOnly: true },
  cartReminders: { enabled: false, delayHours: 24 },
  reviews: { requireApproval: false },
  legal: { businessName: '', grievanceOfficer: '' },
  giftWrap: { enabled: false, fee: 50 },
  returns: { enabled: true, changeOfMind: true, windowDays: 7 },
  international: DEFAULT_INTERNATIONAL,
  giftCards: { sellOnline: false, minAmount: 500, maxAmount: 10000 },
  newsletter: { enabled: false },
};

const classRatesSchema = new Schema<ClassRates>(
  {
    light: { type: Number, required: true, min: 0 },
    standard: { type: Number, required: true, min: 0 },
    heavy: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const regionSchema = new Schema<DeliveryRegion>(
  {
    rates: { type: classRatesSchema, required: true },
    itemsIncluded: { type: Number, required: true, min: 1 },
    extraItemCharge: { type: Number, required: true, min: 0 },
    estimate: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const zoneSchema = new Schema<ZoneSettings>(
  {
    enabled: { type: Boolean, default: true },
    rates: { type: classRatesSchema, required: true },
    itemsIncluded: { type: Number, required: true, min: 1 },
    extraItemCharge: { type: Number, required: true, min: 0 },
    estimate: { type: String, trim: true, default: '' },
    freeDeliveryThreshold: { type: Number, default: null, min: 0 },
  },
  { _id: false }
);

const expressSchema = new Schema<ExpressOption>(
  {
    enabled: { type: Boolean, default: false },
    surcharge: { type: Number, default: 0, min: 0 },
    estimate: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const settingsSchema = new Schema<StoreSettingsAttrs>(
  {
    // Single-document collection: there is exactly one "store" settings row.
    key: { type: String, enum: ['store'], required: true, unique: true },
    store: {
      name: { type: String, required: true, trim: true },
      address: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: null },
    },
    notificationEmail: { type: String, trim: true, default: null },
    delivery: {
      localStates: { type: [String], default: [] },
      local: { type: regionSchema, required: true },
      domestic: { type: regionSchema, required: true },
      freeDeliveryThreshold: { type: Number, default: null, min: 0 },
      processingTime: { type: String, trim: true, default: '' },
      express: {
        local: { type: expressSchema, default: () => DEFAULT_SETTINGS.delivery.express.local },
        domestic: {
          type: expressSchema,
          default: () => DEFAULT_SETTINGS.delivery.express.domestic,
        },
      },
    },
    inventory: {
      defaultLowStockThreshold: { type: Number, required: true, min: 0 },
    },
    cod: {
      enabled: { type: Boolean, default: false },
      fee: { type: Number, default: 40, min: 0 },
      maxOrderTotal: { type: Number, default: 3000, min: 0 },
      localOnly: { type: Boolean, default: true },
    },
    cartReminders: {
      enabled: { type: Boolean, default: false },
      delayHours: { type: Number, default: 24, min: 1 },
    },
    reviews: {
      requireApproval: { type: Boolean, default: false },
    },
    legal: {
      businessName: { type: String, trim: true, default: '' },
      grievanceOfficer: { type: String, trim: true, default: '' },
    },
    giftWrap: {
      enabled: { type: Boolean, default: false },
      fee: { type: Number, default: 50, min: 0 },
    },
    returns: {
      enabled: { type: Boolean, default: true },
      changeOfMind: { type: Boolean, default: true },
      windowDays: { type: Number, default: 7, min: 1, max: 60 },
    },
    international: {
      enabled: { type: Boolean, default: false },
      zones: Object.fromEntries(
        SHIPPING_ZONES.map((key) => [
          key,
          { type: zoneSchema, default: () => DEFAULT_INTERNATIONAL.zones[key] },
        ])
      ),
      blockedCountries: { type: [String], default: () => [...DEFAULT_BLOCKED_COUNTRIES] },
    },
    giftCards: {
      sellOnline: { type: Boolean, default: false },
      minAmount: { type: Number, default: 500, min: 100 },
      maxAmount: { type: Number, default: 10000, min: 100, max: 50000 },
    },
    newsletter: {
      enabled: { type: Boolean, default: false },
    },
    policiesChangedAt: { type: Date, default: null },
    awayUntil: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

const StoreSettings = mongoose.model('StoreSettings', settingsSchema);

export default StoreSettings;
