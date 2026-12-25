import type { z } from 'zod';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';
import { HOME_COUNTRY } from '../../modules/orders/countries.js';

/**
 * Whether a phone number is a real, dialable number, checked against that
 * country's numbering rules (Google's libphonenumber data: lengths and
 * prefixes). The storefront sends numbers with their country code
 * ("+91 98765 43210", "+971 50 123 4567"); a number without one, as saved
 * before country codes, is read as `country`'s (India by default). Same rule
 * as the storefront's validatePhoneNumber.
 */
export function isDialablePhone(phone: string, country: string = HOME_COUNTRY): boolean {
  const parsed = parsePhoneNumberFromString(phone.trim(), {
    defaultCountry: (country || HOME_COUNTRY) as CountryCode,
  });
  return Boolean(parsed?.isValid());
}

/** The account's own phone: optional, and dialable when given. */
export function isDialableProfilePhone(phone: string): boolean {
  return !phone.trim() || isDialablePhone(phone);
}

/** Flags `path` when `phone` is filled in but isn't a dialable number. */
export const checkPhoneField = (
  phone: string,
  country: string,
  ctx: z.RefinementCtx,
  path: string
) => {
  if (!phone || isDialablePhone(phone, country)) return;
  ctx.addIssue({
    code: 'custom',
    path: [path],
    message: 'Enter a valid phone number for the country code chosen',
  });
};

/** An order's contact number. */
export const checkPhone = (
  order: { customerPhone: string; country: string },
  ctx: z.RefinementCtx
) => checkPhoneField(order.customerPhone, order.country, ctx, 'customerPhone');
