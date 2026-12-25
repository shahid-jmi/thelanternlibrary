import { describe, expect, it } from 'vitest';
import { isDialablePhone, isDialableProfilePhone } from './phone.js';
import {
  addressBodySchema,
  registerBodySchema,
} from '../../modules/customers/customer.validators.js';

describe('isDialablePhone', () => {
  it('takes Indian numbers with or without +91, 91 or 0, spaces and dashes', () => {
    for (const phone of [
      '9876543210',
      '+91 98765 43210',
      '+91-9876543210',
      '919876543210',
      '09876543210',
      '(98765) 43-210',
    ]) {
      expect(isDialablePhone(phone, 'IN')).toBe(true);
    }
  });

  it('refuses Indian numbers with too few or too many digits', () => {
    for (const phone of ['98765', '987654321', '98765432101', '+91 98765', 'abcdefghij']) {
      expect(isDialablePhone(phone, 'IN')).toBe(false);
    }
  });

  it('takes 7–15 digits abroad, with an optional +', () => {
    expect(isDialablePhone('+971 50 123 4567', 'AE')).toBe(true);
    expect(isDialablePhone('4155550123', 'US')).toBe(true);
    expect(isDialablePhone('12345', 'AE')).toBe(false);
    expect(isDialablePhone('+1234567890123456', 'AE')).toBe(false);
  });
});

describe('saved address phone rule', () => {
  const address = {
    name: 'Asha',
    phone: '9876543210',
    addressLine: '12 Boulevard Road',
    locality: 'Rajbagh',
    city: 'Srinagar',
    state: 'Jammu and Kashmir',
    pincode: '190008',
  };

  it('accepts a dialable phone and a blank second number', () => {
    expect(addressBodySchema.safeParse(address).success).toBe(true);
  });

  it('refuses a short phone or a short second number', () => {
    const short = addressBodySchema.safeParse({ ...address, phone: '98765' });
    expect(short.success).toBe(false);
    expect(short.error?.issues[0]?.path).toEqual(['phone']);
    const alt = addressBodySchema.safeParse({ ...address, altPhone: '123' });
    expect(alt.error?.issues[0]?.path).toEqual(['altPhone']);
  });
});

describe('isDialableProfilePhone', () => {
  it("is optional, uses India's 10 digits, and lets another country's code through", () => {
    expect(isDialableProfilePhone('')).toBe(true);
    expect(isDialableProfilePhone('9876543210')).toBe(true);
    expect(isDialableProfilePhone('+971 50 123 4567')).toBe(true);
    expect(isDialableProfilePhone('98765')).toBe(false);
    expect(isDialableProfilePhone('+91 98765')).toBe(false);
  });
});

describe('sign-up phone rule', () => {
  const signUp = { email: 'asha@example.com', password: 'a-long-password', name: 'Asha' };

  it('allows no phone or a dialable one, refuses a short one', () => {
    expect(registerBodySchema.safeParse(signUp).success).toBe(true);
    expect(registerBodySchema.safeParse({ ...signUp, phone: '+91 98765 43210' }).success).toBe(
      true
    );
    const short = registerBodySchema.safeParse({ ...signUp, phone: '98765' });
    expect(short.error?.issues[0]?.path).toEqual(['phone']);
  });
});

describe('country codes', () => {
  it("checks a number against its own country's rules", () => {
    expect(isDialablePhone('+44 7400 123456', 'IN')).toBe(true);
    expect(isDialablePhone('+971 50 123 4567', 'IN')).toBe(true);
    // Indian mobiles start with 6–9; this many digits isn't a UAE number.
    expect(isDialablePhone('+91 11111 11111')).toBe(false);
    expect(isDialablePhone('+971 50 12')).toBe(false);
  });

  it('reads a number without a code as the given country (India by default)', () => {
    expect(isDialablePhone('9876543210')).toBe(true);
    expect(isDialablePhone('7400 123456', 'GB')).toBe(true);
    expect(isDialablePhone('9876543210', 'GB')).toBe(false);
  });

  it('lets an optional profile phone be blank', () => {
    expect(isDialableProfilePhone('')).toBe(true);
    expect(isDialableProfilePhone('+91 98765')).toBe(false);
  });
});
