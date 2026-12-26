import { describe, expect, it } from 'vitest';
import { validateOptionalEmail, validatePrice } from '@/app/lib/validation';

describe('validateOptionalEmail', () => {
  it('allows blank, refuses a half-typed address', () => {
    expect(validateOptionalEmail('')).toBeUndefined();
    expect(validateOptionalEmail('name@example.com')).toBeUndefined();
    expect(validateOptionalEmail('name@gmail')).toBe('validation.emailInvalid');
  });
});

describe('validatePrice cap', () => {
  it('stops a price above ₹10,00,000, as the API does', () => {
    expect(validatePrice('1000000')).toBeUndefined();
    expect(validatePrice('1000001')).toBe('validation.priceTooHigh');
  });
});
