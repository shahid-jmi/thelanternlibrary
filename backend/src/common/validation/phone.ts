import type { z } from 'zod';
import { HOME_COUNTRY } from '../../modules/orders/countries.js';

/**
 * Whether a phone number has the digits a courier can dial. Spaces, dashes,
 * dots and brackets are fine. India: 10 digits, optionally after +91, 91 or
 * a leading 0. Abroad: 7–15 digits (with the country code), optionally
 * starting with +. Same rule as the storefront's validatePhone.
 */
export function isDialablePhone(phone: string, country: string): boolean {
  const compact = phone.trim().replace(/[\s().-]/g, '');
  if (country === HOME_COUNTRY) {
    const digits = compact.replace(/^\+?91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
    return /^\d{10}$/.test(digits);
  }
  return /^\+?\d{7,15}$/.test(compact);
}

/**
 * The account's own phone (no country beside it): India's rule, unless it
 * starts with another country's code (+971…). Blank is fine.
 */
export function isDialableProfilePhone(phone: string): boolean {
  const compact = phone.trim().replace(/[\s().-]/g, '');
  if (!compact) return true;
  const abroad = compact.startsWith('+') && !compact.startsWith('+91');
  return isDialablePhone(phone, abroad ? '' : HOME_COUNTRY);
}

/** Flags `path` when `phone` is filled in but can't be dialed for `country`. */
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
    message:
      country === HOME_COUNTRY
        ? 'Enter a 10-digit mobile number'
        : 'Enter a phone number with its country code, e.g. +971 50 123 4567',
  });
};

/** An order's contact number. */
export const checkPhone = (
  order: { customerPhone: string; country: string },
  ctx: z.RefinementCtx
) => checkPhoneField(order.customerPhone, order.country, ctx, 'customerPhone');
