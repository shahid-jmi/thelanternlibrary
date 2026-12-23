import { describe, expect, it } from 'vitest';
import { validateOptionalEmail, validatePhone } from '@/app/lib/validation';

describe('validatePhone', () => {
  const india = validatePhone('IN');
  const abroad = validatePhone('AE');

  it('takes Indian numbers with or without +91, 91 or 0, spaces and dashes', () => {
    for (const phone of [
      '9876543210',
      '+91 98765 43210',
      '+91-9876543210',
      '919876543210',
      '09876543210',
    ]) {
      expect(india(phone)).toBeUndefined();
    }
  });

  it('asks for 10 digits in India, and says when the box is empty', () => {
    expect(india('98765')).toBe('validation.phoneInvalid');
    expect(india('98765432101')).toBe('validation.phoneInvalid');
    expect(india('  ')).toBe('validation.required');
  });

  it('takes 7–15 digits abroad', () => {
    expect(abroad('+971 50 123 4567')).toBeUndefined();
    expect(abroad('12345')).toBe('validation.phoneAbroadInvalid');
  });
});

describe('validateOptionalEmail', () => {
  it('allows blank, refuses a half-typed address', () => {
    expect(validateOptionalEmail('')).toBeUndefined();
    expect(validateOptionalEmail('name@example.com')).toBeUndefined();
    expect(validateOptionalEmail('name@gmail')).toBe('validation.emailInvalid');
  });
});
