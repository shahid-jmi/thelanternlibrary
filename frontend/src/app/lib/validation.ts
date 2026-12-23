const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PINCODE_PATTERN = /^\d{6}$/;

export type FieldErrorKey =
  | 'validation.emailRequired'
  | 'validation.emailInvalid'
  | 'validation.passwordRequired'
  | 'validation.passwordTooShort';

export function validateEmail(value: string): FieldErrorKey | undefined {
  if (!value.trim()) return 'validation.emailRequired';
  if (!EMAIL_PATTERN.test(value.trim())) return 'validation.emailInvalid';
  return undefined;
}

export function validatePassword(value: string): FieldErrorKey | undefined {
  if (!value) return 'validation.passwordRequired';
  if (value.length < MIN_PASSWORD_LENGTH) return 'validation.passwordTooShort';
  return undefined;
}

export type RequiredErrorKey = 'validation.required';

export function validateRequired(value: string): RequiredErrorKey | undefined {
  return value.trim() ? undefined : 'validation.required';
}

export type PriceErrorKey = 'validation.required' | 'validation.priceInvalid';

export function validatePrice(value: string): PriceErrorKey | undefined {
  if (!value.trim()) return 'validation.required';
  const amount = Number(value);
  if (Number.isNaN(amount) || amount < 0) return 'validation.priceInvalid';
  return undefined;
}

export type CompareAtPriceErrorKey = 'validation.compareAtPriceInvalid';

/** Sale "was" price: blank, or a whole number above the real price. */
export function validateCompareAtPrice(
  value: string,
  price: string
): CompareAtPriceErrorKey | undefined {
  if (!value.trim()) return undefined;
  const amount = Number(value);
  if (!Number.isInteger(amount) || amount <= Number(price)) {
    return 'validation.compareAtPriceInvalid';
  }
  return undefined;
}

/** Blank → null, otherwise the number. */
export const toCompareAtPrice = (value: string): number | null =>
  value.trim() ? Number(value) : null;

export type ItemSlugErrorKey = 'validation.itemSlugInvalid';

/** Optional web address on a book/product: blank, or lowercase words joined by dashes. */
export function validateItemSlug(value: string): ItemSlugErrorKey | undefined {
  const slug = value.trim().toLowerCase();
  if (!slug) return undefined;
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80
    ? undefined
    : 'validation.itemSlugInvalid';
}

export type SlugErrorKey = 'validation.required' | 'validation.slugInvalid';

export function validateSlug(value: string): SlugErrorKey | undefined {
  if (!value.trim()) return 'validation.required';
  if (!SLUG_PATTERN.test(value.trim())) return 'validation.slugInvalid';
  return undefined;
}

export type PincodeErrorKey = 'validation.required' | 'validation.pincodeInvalid';

export function validatePincode(value: string): PincodeErrorKey | undefined {
  if (!value.trim()) return 'validation.required';
  if (!PINCODE_PATTERN.test(value.trim())) return 'validation.pincodeInvalid';
  return undefined;
}

// Abroad: letters, digits, spaces and dashes (some places have none).
const POSTAL_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 -]{0,11}$/;

export type PostalCodeErrorKey = PincodeErrorKey | 'validation.postalCodeInvalid';

/** India: a 6-digit pincode is required. Abroad: optional, checked loosely. */
export function validatePostalCode(country: string) {
  return (value: string): PostalCodeErrorKey | undefined => {
    if (country === 'IN') return validatePincode(value);
    if (value.trim() && !POSTAL_CODE_PATTERN.test(value.trim())) {
      return 'validation.postalCodeInvalid';
    }
    return undefined;
  };
}

export type PhoneErrorKey =
  | 'validation.required'
  | 'validation.phoneInvalid'
  | 'validation.phoneAbroadInvalid'
  | 'validation.phoneProfileInvalid';

/**
 * A number the courier can dial. Spaces, dashes, dots and brackets are fine.
 * India: 10 digits, optionally after +91, 91 or a leading 0. Abroad: 7–15
 * digits with the country code. Same rule as the server's isDialablePhone.
 */
export function validatePhone(country: string) {
  return (value: string): PhoneErrorKey | undefined => {
    if (!value.trim()) return 'validation.required';
    const compact = value.trim().replace(/[\s().-]/g, '');
    if (country === 'IN') {
      const digits = compact.replace(/^\+?91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
      return /^\d{10}$/.test(digits) ? undefined : 'validation.phoneInvalid';
    }
    return /^\+?\d{7,15}$/.test(compact) ? undefined : 'validation.phoneAbroadInvalid';
  };
}

/** A second number: may be left blank, but if typed must be dialable too. */
export function validateOptionalPhone(country: string) {
  const check = validatePhone(country);
  return (value: string): PhoneErrorKey | undefined => (value.trim() ? check(value) : undefined);
}

/**
 * The account's own phone, which has no country beside it: optional, and
 * India's rule (10 digits) — unless it starts with another country's code
 * (+971…), so a customer abroad can still keep their number.
 */
export function validateProfilePhone(value: string): PhoneErrorKey | undefined {
  const compact = value.trim().replace(/[\s().-]/g, '');
  if (!compact) return undefined;
  if (compact.startsWith('+') && !compact.startsWith('+91')) {
    return validatePhone('')(value) && 'validation.phoneProfileInvalid';
  }
  return validatePhone('IN')(value) && 'validation.phoneProfileInvalid';
}

export type OptionalEmailErrorKey = 'validation.emailInvalid';

/** An email that may be left blank, but if typed must look like one. */
export function validateOptionalEmail(value: string): OptionalEmailErrorKey | undefined {
  if (!value.trim()) return undefined;
  return EMAIL_PATTERN.test(value.trim()) ? undefined : 'validation.emailInvalid';
}

/** India: pick a state. Abroad: the state / region is optional. */
export function validateRegion(country: string) {
  return (value: string): RequiredErrorKey | undefined =>
    country === 'IN' ? validateRequired(value) : undefined;
}

export type ConfirmPasswordErrorKey = 'validation.required' | 'validation.passwordMismatch';

export function validateConfirmPassword(password: string) {
  return (value: string): ConfirmPasswordErrorKey | undefined => {
    if (!value) return 'validation.required';
    if (value !== password) return 'validation.passwordMismatch';
    return undefined;
  };
}

export type YearErrorKey = 'validation.yearInvalid';

/** Optional four-digit year (blank is allowed). Bounds mirror the backend. */
export function validateOptionalYear(value: string): YearErrorKey | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const year = Number(trimmed);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return 'validation.yearInvalid';
  return undefined;
}
