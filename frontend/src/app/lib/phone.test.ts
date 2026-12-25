import { describe, expect, it } from 'vitest';
import {
  flagEmoji,
  joinPhone,
  phoneCountryOptions,
  splitPhone,
  validateOptionalPhoneNumber,
  validatePhoneNumber,
} from '@/app/lib/phone';

describe('validatePhoneNumber', () => {
  it('takes real numbers for their country code', () => {
    for (const phone of [
      '+91 98765 43210',
      '+91-9876543210',
      '+971 50 123 4567',
      '+44 7400 123456',
      '+1 415 555 2671',
    ]) {
      expect(validatePhoneNumber(phone)).toBeUndefined();
    }
  });

  it('reads a number without a code as Indian, as saved before codes', () => {
    expect(validatePhoneNumber('9876543210')).toBeUndefined();
    expect(validatePhoneNumber('09876543210')).toBeUndefined();
  });

  it("refuses numbers that aren't real for their country, and says which kind", () => {
    expect(validatePhoneNumber('+91 98765')).toBe('validation.phoneInvalid');
    // Indian mobiles don't start with 1.
    expect(validatePhoneNumber('+91 11111 11111')).toBe('validation.phoneInvalid');
    expect(validatePhoneNumber('+971 50 12')).toBe('validation.phoneAbroadInvalid');
    expect(validatePhoneNumber('  ')).toBe('validation.required');
  });

  it('lets an optional number be blank', () => {
    expect(validateOptionalPhoneNumber('')).toBeUndefined();
    expect(validateOptionalPhoneNumber('+91 98765')).toBe('validation.phoneInvalid');
  });
});

describe('splitting and joining', () => {
  it('splits a stored number into its country and the rest', () => {
    expect(splitPhone('+971 50 123 4567')).toEqual({ country: 'AE', national: '501234567' });
    expect(splitPhone('+91 98765 43210')).toEqual({ country: 'IN', national: '9876543210' });
    // No code: the form's country (India unless it says otherwise).
    expect(splitPhone('9876543210')).toEqual({ country: 'IN', national: '9876543210' });
    expect(splitPhone('', 'GB')).toEqual({ country: 'GB', national: '' });
  });

  it('joins them back with the code, tidied when the number is real', () => {
    expect(joinPhone('IN', '9876543210')).toBe('+91 98765 43210');
    expect(joinPhone('AE', '050 123 4567')).toBe('+971 50 123 4567');
    expect(joinPhone('IN', '98765')).toBe('+91 98765');
    expect(joinPhone('IN', '  ')).toBe('');
  });
});

describe('the country list', () => {
  it('has every country with its code and flag, India first', () => {
    const options = phoneCountryOptions('en');
    expect(options[0]).toEqual({ code: 'IN', name: 'India', dial: '91' });
    expect(options.length).toBeGreaterThan(200);
    expect(options.find((option) => option.code === 'AE')?.dial).toBe('971');
    expect(flagEmoji('IN')).toBe('🇮🇳');
  });
});
