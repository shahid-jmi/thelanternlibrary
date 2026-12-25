// Currencies a shopper can see prices in, besides rupees. Display only:
// checkout always charges INR, and the shopper's card or bank converts.
// Chosen for where the shop's customers abroad live (see the shipping zones
// in orders/countries.ts). The storefront offers them in this order.
export const BASE_CURRENCY = 'INR';

export const DISPLAY_CURRENCIES = [
  'USD',
  'GBP',
  'EUR',
  'CAD',
  'AUD',
  'NZD',
  'AED',
  'SAR',
  'QAR',
  'KWD',
  'OMR',
  'BHD',
  'SGD',
  'MYR',
  'NPR',
  'BDT',
  'LKR',
] as const;

export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number];
