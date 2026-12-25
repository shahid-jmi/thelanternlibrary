import { describe, expect, it } from 'vitest';
import { validateOptionalEmail } from '@/app/lib/validation';

describe('validateOptionalEmail', () => {
  it('allows blank, refuses a half-typed address', () => {
    expect(validateOptionalEmail('')).toBeUndefined();
    expect(validateOptionalEmail('name@example.com')).toBeUndefined();
    expect(validateOptionalEmail('name@gmail')).toBe('validation.emailInvalid');
  });
});
