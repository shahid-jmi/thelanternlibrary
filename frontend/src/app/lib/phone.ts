import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js/max';

// Phone numbers are kept with their country code, as "+91 98765 43210".
// A number without one (saved before country codes) is Indian.
export const PHONE_HOME_COUNTRY: CountryCode = 'IN';

const ALL_COUNTRIES = new Set<string>(getCountries());

export const isPhoneCountry = (code: string | undefined): code is CountryCode =>
  Boolean(code && ALL_COUNTRIES.has(code));

/** "IN" → 🇮🇳. (Windows shows the two letters instead of a flag.) */
export const flagEmoji = (code: string): string =>
  String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));

export const callingCode = (country: CountryCode): string => getCountryCallingCode(country);

/**
 * A stored number, split for the field: its country and the rest. A number
 * without "+" is read as `fallback`'s (India unless the form says otherwise).
 */
export function splitPhone(
  value: string,
  fallback: CountryCode = PHONE_HOME_COUNTRY
): { country: CountryCode; national: string } {
  const trimmed = value.trim();
  if (!trimmed.startsWith('+')) return { country: fallback, national: trimmed };
  const parsed = parsePhoneNumberFromString(trimmed);
  const country = parsed?.country ?? parsed?.getPossibleCountries()[0];
  if (parsed && country) return { country, national: parsed.nationalNumber };
  // An unknown or half-typed number: keep it as typed.
  return { country: fallback, national: trimmed };
}

/**
 * The field's two parts as one number to save: "+91 98765 43210" when it's
 * a real number, else the code and the digits as typed (the check then says
 * what's wrong). Blank when nothing is typed.
 */
export function joinPhone(country: CountryCode, national: string): string {
  const typed = national.trim();
  if (!typed) return '';
  const parsed = parsePhoneNumberFromString(typed, country);
  if (parsed?.isValid()) return parsed.formatInternational();
  // Typed with its own "+code": keep it whole.
  if (typed.startsWith('+')) return typed;
  return `+${callingCode(country)} ${typed}`;
}

/** Whether the number is real for its country code (Indian when it has none). */
export function isValidPhone(value: string): boolean {
  return Boolean(parsePhoneNumberFromString(value.trim(), PHONE_HOME_COUNTRY)?.isValid());
}

/** Which country a number is for, to word its error. */
export function phoneCountryOf(value: string): CountryCode {
  return splitPhone(value).country;
}

export interface PhoneCountryOption {
  code: CountryCode;
  name: string;
  dial: string;
}

const namesByLanguage = new Map<string, Intl.DisplayNames>();

/** Every country with a dialling code: India first, then by name in `language`. */
export function phoneCountryOptions(language = 'en'): PhoneCountryOption[] {
  let names = namesByLanguage.get(language);
  if (!names) {
    names = new Intl.DisplayNames([language, 'en'], { type: 'region' });
    namesByLanguage.set(language, names);
  }
  const display = names;
  const options = getCountries().map((code) => ({
    code,
    name: display.of(code) ?? code,
    dial: callingCode(code),
  }));
  const home = options.find((option) => option.code === PHONE_HOME_COUNTRY)!;
  return [
    home,
    ...options
      .filter((option) => option.code !== PHONE_HOME_COUNTRY)
      .sort((a, b) => a.name.localeCompare(b.name, language)),
  ];
}

export type PhoneErrorKey =
  'validation.required' | 'validation.phoneInvalid' | 'validation.phoneAbroadInvalid';

/**
 * A number someone can be reached on: real for its country code (lengths and
 * prefixes per Google's numbering data). Same rule as the server's
 * isDialablePhone.
 */
export function validatePhoneNumber(value: string): PhoneErrorKey | undefined {
  if (!value.trim()) return 'validation.required';
  if (isValidPhone(value)) return undefined;
  return phoneCountryOf(value) === PHONE_HOME_COUNTRY
    ? 'validation.phoneInvalid'
    : 'validation.phoneAbroadInvalid';
}

/** A number that may be left blank (a second number, the profile's phone). */
export function validateOptionalPhoneNumber(value: string): PhoneErrorKey | undefined {
  return value.trim() ? validatePhoneNumber(value) : undefined;
}
