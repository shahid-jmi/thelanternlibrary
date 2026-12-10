import { describe, expect, it } from 'vitest';
import { SHIPPING_ZONES } from '@/app/api/types';
import { countryName, regionLine, ZONE_COUNTRIES } from './countries';

describe('countries', () => {
  it('lists each country once (212, as in the backend), India in no zone', () => {
    const all = SHIPPING_ZONES.flatMap((zone) => ZONE_COUNTRIES[zone]);
    expect(all).toHaveLength(212);
    expect(new Set(all).size).toBe(all.length);
    expect(all).not.toContain('IN');
    expect(all.every((code) => countryName(code) !== code)).toBe(true);
  });

  it('adds the country to an address line only abroad', () => {
    expect(regionLine({ state: 'Jammu and Kashmir', pincode: '190001', country: 'IN' })).toBe(
      'Jammu and Kashmir - 190001'
    );
    expect(regionLine({ state: '', pincode: 'SW1A 1AA', country: 'GB' })).toBe(
      'SW1A 1AA, United Kingdom'
    );
    expect(regionLine({ state: 'Dubai', pincode: '', country: 'AE' })).toBe(
      'Dubai, United Arab Emirates'
    );
  });
});
