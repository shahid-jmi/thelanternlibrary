import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { usePublicSettings } from '@/app/queries/orders';
import type { ShippingZone } from '@/app/api/types';

export const HOME_COUNTRY = 'IN';

const namesByLanguage = new Map<string, Intl.DisplayNames>();

/** A country's name in the given language, from its ISO code. */
export function countryName(code: string, language = 'en'): string {
  let names = namesByLanguage.get(language);
  if (!names) {
    names = new Intl.DisplayNames([language, 'en'], { type: 'region' });
    namesByLanguage.set(language, names);
  }
  return names.of(code) ?? code;
}

export interface CountryOption {
  code: string;
  name: string;
}

/**
 * The countries the shop delivers to, India first and the rest by name in
 * the current language. `keep` adds a country that is no longer offered
 * (e.g. a saved address), so its form still shows it.
 */
export function useCountryOptions(keep?: string): CountryOption[] {
  const { i18n } = useTranslation();
  const settings = usePublicSettings();
  const codes = settings.data?.international?.countries;
  return useMemo(() => {
    const language = i18n.language;
    const abroad = new Set(codes ?? []);
    if (keep && keep !== HOME_COUNTRY) abroad.add(keep);
    const sorted = [...abroad]
      .map((code) => ({ code, name: countryName(code, language) }))
      .sort((a, b) => a.name.localeCompare(b.name, language));
    return [{ code: HOME_COUNTRY, name: countryName(HOME_COUNTRY, language) }, ...sorted];
  }, [codes, keep, i18n.language]);
}

/** "State - pincode", plus the country when it isn't India. */
export function regionLine(
  address: { state: string; pincode: string; country?: string },
  language = 'en'
): string {
  const country =
    address.country && address.country !== HOME_COUNTRY
      ? countryName(address.country, language)
      : '';
  return [[address.state, address.pincode].filter(Boolean).join(' - '), country]
    .filter(Boolean)
    .join(', ');
}

const codes = (list: string): string[] => list.trim().split(/\s+/);

/** Mirrors ZONE_COUNTRIES in backend orders/countries.ts (for admin Settings). */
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
