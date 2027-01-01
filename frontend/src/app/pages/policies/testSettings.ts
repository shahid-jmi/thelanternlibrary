import type { PublicSettings } from '@/app/api/types';

/** A full set of shop settings for the policy and contact page tests. */
export const settings: PublicSettings = {
  storeName: 'The Lantern Library',
  freeDeliveryThreshold: 1500,
  processingTime: 'Ships within 1–2 business days',
  localStates: ['Jammu and Kashmir', 'Ladakh'],
  estimates: { local: '2–4 business days', domestic: '5–8 business days' },
  contact: {
    businessName: 'Lantern Books',
    address: 'Rajbagh, Srinagar',
    phone: '+91 98765 43210',
    email: 'shop@example.com',
    grievanceOfficer: 'Mehak Shafi',
  },
  cod: { enabled: true, fee: 40, maxOrderTotal: 3000, localOnly: true },
  returns: { enabled: true, changeOfMind: true, windowDays: 7 },
  returnWindowDays: 7,
  express: {
    local: { enabled: false, surcharge: 60, estimate: '1–2 business days' },
    domestic: { enabled: false, surcharge: 120, estimate: '2–4 business days' },
  },
  international: {
    enabled: false,
    countries: [],
    zones: {
      neighbours: { enabled: true, estimate: '7–12 business days', freeDeliveryThreshold: 4500 },
      middle_east: { enabled: true, estimate: '7–12 business days', freeDeliveryThreshold: 4500 },
      europe: {
        enabled: true,
        estimate: '10–15 business days',
        freeDeliveryThreshold: null,
        startingRate: 1400,
      },
      north_america: {
        enabled: false,
        estimate: '10–15 business days',
        freeDeliveryThreshold: 4500,
      },
      rest_of_world: {
        enabled: true,
        estimate: '10–20 business days',
        freeDeliveryThreshold: 4500,
      },
    },
  },
  onlinePayments: false,
  giftCards: { sellOnline: false, minAmount: 500, maxAmount: 10000 },
  newsletter: { enabled: true },
};
