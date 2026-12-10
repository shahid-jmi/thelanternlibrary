// Countries the shop can deliver to, by ISO 3166-1 alpha-2 code, grouped
// into the international shipping zones. India is home: it is priced by the
// local / rest-of-India rates, not a zone. Names come from Intl.DisplayNames
// wherever they are shown, so only codes live here.

export const HOME_COUNTRY = 'IN';

export const SHIPPING_ZONES = [
  'neighbours',
  'middle_east',
  'europe',
  'north_america',
  'rest_of_world',
] as const;
export type ShippingZone = (typeof SHIPPING_ZONES)[number];

// For messages and emails (the admin and storefront have their own wording).
export const ZONE_LABELS: Record<ShippingZone, string> = {
  neighbours: 'Neighbouring countries',
  middle_east: 'Gulf and Middle East',
  europe: 'Europe and UK',
  north_america: 'USA and Canada',
  rest_of_world: 'Rest of the world',
};

const codes = (list: string): string[] => list.trim().split(/\s+/);

export const ZONE_COUNTRIES: Record<ShippingZone, readonly string[]> = {
  neighbours: codes('NP BT BD LK MV PK MM'),
  middle_east: codes('AE SA QA KW OM BH JO LB IQ IL PS YE TR IR SY'),
  europe: codes(`
    GB IE FR DE NL BE LU CH AT IT ES PT DK SE NO FI IS PL CZ SK HU SI HR BA RS
    ME MK AL GR BG RO MD UA BY RU LT LV EE CY MT MC AD SM VA LI GI GG JE IM FO
  `),
  north_america: codes('US CA'),
  rest_of_world: codes(`
    AF AM AZ GE KZ KG TJ TM UZ MN CN HK MO TW JP KR KP BN KH ID LA MY PH SG TH TL VN
    AU NZ FJ PG SB VU WS TO KI TV NR PW FM MH NC PF
    DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS
    LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW
    RE YT
    MX GT BZ SV HN NI CR PA CU DO HT JM TT BS BB AG DM GD KN LC VC PR BM KY AW CW GL
    AR BO BR CL CO EC GY PY PE SR UY VE
  `),
};

const ZONE_BY_COUNTRY = new Map<string, ShippingZone>(
  SHIPPING_ZONES.flatMap((zone) => ZONE_COUNTRIES[zone].map((code) => [code, zone] as const))
);

// Every country outside India the checkout can name.
export const INTERNATIONAL_COUNTRIES: readonly string[] = [...ZONE_BY_COUNTRY.keys()];

export const COUNTRY_CODES: readonly string[] = [HOME_COUNTRY, ...INTERNATIONAL_COUNTRIES];

export const zoneForCountry = (code: string): ShippingZone | null =>
  ZONE_BY_COUNTRY.get(code) ?? null;

// Blocked until the shop decides otherwise: sanctions, or post and couriers
// from India not running. The admin can change the list.
export const DEFAULT_BLOCKED_COUNTRIES = ['PK', 'IR', 'SY', 'KP', 'CU', 'RU', 'BY'];

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (code: string): string => countryNames.of(code) ?? code;

// A postal code abroad: letters, digits, spaces and dashes (some places have none).
export const POSTAL_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 -]{0,11}$/;
