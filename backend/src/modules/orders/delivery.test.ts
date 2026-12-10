import { describe, expect, it } from 'vitest';
import { calculateDelivery, calculateInternationalDelivery } from './delivery.js';
import { DEFAULT_INTERNATIONAL, DEFAULT_SETTINGS } from '../settings/settings.model.js';
import { INTERNATIONAL_COUNTRIES, SHIPPING_ZONES, ZONE_COUNTRIES } from './countries.js';

const settings = DEFAULT_SETTINGS.delivery;

describe('calculateDelivery', () => {
  it('charges the local rate for the heaviest item class', () => {
    const quote = calculateDelivery(
      [
        { shippingClass: 'light', quantity: 1 },
        { shippingClass: 'heavy', quantity: 1 },
      ],
      500,
      'Jammu and Kashmir',
      settings
    );
    expect(quote).toMatchObject({ region: 'local', charge: 90, isFree: false });
  });

  it('adds a charge per item beyond those included', () => {
    const quote = calculateDelivery(
      [{ shippingClass: 'standard', quantity: 4 }],
      800,
      'Delhi',
      settings
    );
    expect(quote.charge).toBe(90 + 2 * 20);
  });

  it('is free at or above the threshold', () => {
    const quote = calculateDelivery(
      [{ shippingClass: 'heavy', quantity: 1 }],
      1500,
      'Delhi',
      settings
    );
    expect(quote).toMatchObject({ charge: 0, isFree: true });
  });

  it('has no threshold when it is null', () => {
    const quote = calculateDelivery([{ shippingClass: 'light', quantity: 1 }], 99999, 'Delhi', {
      ...settings,
      freeDeliveryThreshold: null,
    });
    expect(quote.charge).toBe(60);
  });

  describe('express', () => {
    const withExpress = {
      ...settings,
      express: {
        local: { enabled: true, surcharge: 60, estimate: '1–2 business days' },
        domestic: { enabled: false, surcharge: 120, estimate: '2–4 business days' },
      },
    };

    it('adds the express charge on top of standard delivery', () => {
      const quote = calculateDelivery(
        [{ shippingClass: 'standard', quantity: 1 }],
        500,
        'Ladakh',
        withExpress,
        'express'
      );
      expect(quote).toMatchObject({
        speed: 'express',
        charge: 50 + 60,
        isFree: false,
        estimate: '1–2 business days',
        standardEstimate: '2–4 business days',
        express: { surcharge: 60, estimate: '1–2 business days' },
      });
    });

    it('charges only the express part when standard delivery is free', () => {
      const quote = calculateDelivery(
        [{ shippingClass: 'heavy', quantity: 1 }],
        1500,
        'Jammu and Kashmir',
        withExpress,
        'express'
      );
      expect(quote).toMatchObject({ speed: 'express', charge: 60, isFree: false });
    });

    it('falls back to standard where express is switched off', () => {
      const quote = calculateDelivery(
        [{ shippingClass: 'light', quantity: 1 }],
        500,
        'Delhi',
        withExpress,
        'express'
      );
      expect(quote).toMatchObject({ speed: 'standard', charge: 60, express: null });
    });

    it('is offered but not charged when standard is picked', () => {
      const quote = calculateDelivery(
        [{ shippingClass: 'light', quantity: 1 }],
        500,
        'Ladakh',
        withExpress
      );
      expect(quote).toMatchObject({ speed: 'standard', charge: 40 });
      expect(quote.express).toEqual({ surcharge: 60, estimate: '1–2 business days' });
    });
  });
});

describe('calculateInternationalDelivery', () => {
  const international = { ...DEFAULT_INTERNATIONAL, enabled: true };

  it('puts every country in exactly one zone, India in none', () => {
    const all = SHIPPING_ZONES.flatMap((zone) => ZONE_COUNTRIES[zone]);
    expect(new Set(all).size).toBe(all.length);
    expect(INTERNATIONAL_COUNTRIES).not.toContain('IN');
  });

  it("charges the zone's rate plus extra items", () => {
    const quote = calculateInternationalDelivery(
      [{ shippingClass: 'heavy', quantity: 3 }],
      1000,
      'US',
      international
    );
    expect(quote).toMatchObject({ zone: 'north_america', charge: 3800 + 2 * 600, isFree: false });
  });

  it("is free from the zone's threshold, and refuses a zone that is off", () => {
    expect(
      calculateInternationalDelivery(
        [{ shippingClass: 'light', quantity: 1 }],
        4500,
        'GB',
        international
      )
    ).toMatchObject({ charge: 0, isFree: true });
    const off = {
      ...international,
      zones: { ...international.zones, europe: { ...international.zones.europe, enabled: false } },
    };
    expect(
      calculateInternationalDelivery([{ shippingClass: 'light', quantity: 1 }], 500, 'GB', off)
    ).toHaveProperty('error');
  });
});
