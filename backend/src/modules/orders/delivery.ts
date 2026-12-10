import { SHIPPING_CLASSES, type ShippingClass } from '../../common/constants/catalog.js';
import type {
  DeliveryRegion,
  DeliverySettings,
  ExpressOption,
  InternationalSettings,
} from '../settings/settings.model.js';
import type { DeliverySpeed } from './order.model.js';
import { countryName, HOME_COUNTRY, zoneForCountry, type ShippingZone } from './countries.js';

export interface DeliveryLine {
  shippingClass: ShippingClass;
  quantity: number;
}

// Within India; abroad is 'international'.
export type IndiaRegionKey = 'local' | 'domestic';
export type DeliveryRegionKey = IndiaRegionKey | 'international';

export interface DeliveryQuote {
  region: DeliveryRegionKey;
  // Abroad: the shipping zone the country is in. null within India.
  zone: ShippingZone | null;
  // The speed charged for: express only when asked for and offered here.
  speed: DeliverySpeed;
  charge: number;
  isFree: boolean;
  estimate: string;
  // The standard estimate, and express when it is offered for this region.
  standardEstimate: string;
  express: { surcharge: number; estimate: string } | null;
}

const heaviestClass = (lines: DeliveryLine[]): ShippingClass =>
  lines.reduce<ShippingClass>(
    (heaviest, line) =>
      SHIPPING_CLASSES.indexOf(line.shippingClass) > SHIPPING_CLASSES.indexOf(heaviest)
        ? line.shippingClass
        : heaviest,
    'light'
  );

export const regionForState = (state: string, settings: DeliverySettings): IndiaRegionKey =>
  settings.localStates.includes(state) ? 'local' : 'domestic';

// The base rate for the heaviest item's class, plus a charge for each item
// beyond the ones the base rate covers.
const parcelCharge = (lines: DeliveryLine[], region: DeliveryRegion): number => {
  if (lines.length === 0) return 0;
  const totalItems = lines.reduce((sum, line) => sum + line.quantity, 0);
  const extraItems = Math.max(0, totalItems - region.itemsIncluded);
  return region.rates[heaviestClass(lines)] + extraItems * region.extraItemCharge;
};

export const expressFor = (
  region: IndiaRegionKey,
  settings: DeliverySettings
): ExpressOption | null => {
  const option = settings.express?.[region];
  return option?.enabled ? option : null;
};

// Standard delivery = base rate for the region and the heaviest item's class
//          + a charge for each item beyond the ones the base rate covers,
//          → free once the subtotal reaches the free-delivery threshold.
// Express = standard delivery (free or not) + the region's express charge.
export const calculateDelivery = (
  lines: DeliveryLine[],
  subtotal: number,
  state: string,
  settings: DeliverySettings,
  requestedSpeed: DeliverySpeed = 'standard'
): DeliveryQuote => {
  const regionKey = regionForState(state, settings);
  const region = settings[regionKey];
  const expressOption = lines.length > 0 ? expressFor(regionKey, settings) : null;
  const express = expressOption
    ? { surcharge: expressOption.surcharge, estimate: expressOption.estimate }
    : null;
  const speed: DeliverySpeed = requestedSpeed === 'express' && express ? 'express' : 'standard';

  const threshold = settings.freeDeliveryThreshold;
  const standardIsFree = lines.length > 0 && threshold !== null && subtotal >= threshold;
  const standardCharge = standardIsFree ? 0 : parcelCharge(lines, region);

  const common = {
    region: regionKey,
    zone: null,
    speed,
    standardEstimate: region.estimate,
    express,
  };
  if (speed === 'express' && express) {
    const charge = standardCharge + express.surcharge;
    return { ...common, charge, isFree: charge === 0, estimate: express.estimate };
  }
  return { ...common, charge: standardCharge, isFree: standardIsFree, estimate: region.estimate };
};

// Why an order can't go to this country, or null when it can.
export const internationalUnavailable = (
  country: string,
  settings: InternationalSettings
): string | null => {
  const zone = zoneForCountry(country);
  if (
    !settings.enabled ||
    !zone ||
    !settings.zones[zone].enabled ||
    settings.blockedCountries.includes(country)
  ) {
    return `We don't deliver to ${countryName(country)} yet. Please message us and we'll see what we can do.`;
  }
  return null;
};

// Abroad: the zone's rate for the heaviest item's class, plus extra items,
// → free once the subtotal reaches the zone's threshold. No express.
export const calculateInternationalDelivery = (
  lines: DeliveryLine[],
  subtotal: number,
  country: string,
  settings: InternationalSettings
): DeliveryQuote | { error: string } => {
  const unavailable = internationalUnavailable(country, settings);
  const zone = zoneForCountry(country);
  if (unavailable || !zone) return { error: unavailable ?? 'Unknown country' };
  const zoneSettings = settings.zones[zone];
  const threshold = zoneSettings.freeDeliveryThreshold;
  const isFree = lines.length > 0 && threshold !== null && subtotal >= threshold;
  return {
    region: 'international',
    zone,
    speed: 'standard',
    charge: isFree ? 0 : parcelCharge(lines, zoneSettings),
    isFree,
    estimate: zoneSettings.estimate,
    standardEstimate: zoneSettings.estimate,
    express: null,
  };
};

// The free-delivery threshold that applies to a destination (null = none).
export const freeDeliveryThresholdFor = (
  country: string,
  delivery: DeliverySettings,
  international: InternationalSettings
): number | null => {
  if (country === HOME_COUNTRY) return delivery.freeDeliveryThreshold;
  const zone = zoneForCountry(country);
  return zone ? international.zones[zone].freeDeliveryThreshold : null;
};
