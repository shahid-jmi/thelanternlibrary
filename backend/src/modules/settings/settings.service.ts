import StoreSettings, {
  DEFAULT_SETTINGS,
  type StoreSettingsAttrs,
  type StoreSettingsLean,
} from './settings.model.js';
import type { UpdateSettingsInput } from './settings.validators.js';
import { RETURN_WINDOW_DAYS } from '../orders/order.constants.js';
import { razorpayEnabled } from '../payments/razorpay.client.js';

export type StoreSettingsDto = Omit<StoreSettingsAttrs, 'key'>;

export interface PublicSettingsDto {
  storeName: string;
  freeDeliveryThreshold: number | null;
  processingTime: string;
  localStates: string[];
  estimates: { local: string; domestic: string };
  // For the contact and policy pages.
  contact: {
    businessName: string;
    address: string;
    phone: string;
    email: string | null;
    grievanceOfficer: string;
  };
  cod: { enabled: boolean; fee: number; maxOrderTotal: number | null; localOnly: boolean };
  returnWindowDays: number;
  // Pay on the site (Razorpay) at checkout. False while the keys are unset:
  // paying first is then unavailable.
  onlinePayments: boolean;
}

const toDto = (settings: StoreSettingsLean): StoreSettingsDto => ({
  store: settings.store,
  notificationEmail: settings.notificationEmail ?? null,
  delivery: settings.delivery,
  inventory: settings.inventory,
  // Settings saved before these existed don't have them yet.
  cod: settings.cod ?? DEFAULT_SETTINGS.cod,
  cartReminders: settings.cartReminders ?? DEFAULT_SETTINGS.cartReminders,
  reviews: settings.reviews ?? DEFAULT_SETTINGS.reviews,
  legal: settings.legal ?? DEFAULT_SETTINGS.legal,
  giftWrap: settings.giftWrap ?? DEFAULT_SETTINGS.giftWrap,
});

// Returns the stored settings, falling back to the defaults until an admin
// saves them for the first time — so a fresh database works out of the box.
export const getSettings = async (): Promise<StoreSettingsDto> => {
  const stored = await StoreSettings.findOne({ key: 'store' }).lean<StoreSettingsLean>().exec();
  return toDto(stored ?? DEFAULT_SETTINGS);
};

export const getPublicSettings = async (): Promise<PublicSettingsDto> => {
  const { store, delivery, cod, legal } = await getSettings();
  return {
    storeName: store.name,
    freeDeliveryThreshold: delivery.freeDeliveryThreshold,
    processingTime: delivery.processingTime,
    localStates: delivery.localStates,
    estimates: { local: delivery.local.estimate, domestic: delivery.domestic.estimate },
    contact: {
      businessName: legal.businessName || store.name,
      address: store.address,
      phone: store.phone,
      email: store.email,
      grievanceOfficer: legal.grievanceOfficer,
    },
    cod,
    returnWindowDays: RETURN_WINDOW_DAYS,
    onlinePayments: razorpayEnabled(),
  };
};

export const updateSettings = async (payload: UpdateSettingsInput): Promise<StoreSettingsDto> => {
  const updated = await StoreSettings.findOneAndUpdate(
    { key: 'store' },
    { ...payload, key: 'store' },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  )
    .lean<StoreSettingsLean>()
    .exec();
  return toDto(updated!);
};

export const getDefaultLowStockThreshold = async (): Promise<number> =>
  (await getSettings()).inventory.defaultLowStockThreshold;
