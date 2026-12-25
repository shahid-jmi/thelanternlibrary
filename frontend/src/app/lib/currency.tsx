import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getExchangeRates } from '@/app/api/currency';
import { usePublicSettings } from '@/app/queries/orders';

/**
 * Prices in the shopper's currency, for shoppers abroad. Display only: every
 * price is set and charged in rupees, and a card from abroad is converted by
 * the shopper's bank, so a converted price is always labelled approximate and
 * shown beside the rupee price, never instead of it.
 *
 * Offered only while delivery abroad is switched on in admin Settings and
 * rates have loaded; otherwise everything stays in rupees.
 */

export const HOME_CURRENCY = 'INR';
const STORAGE_KEY = 'lantern-currency';

// A country's usual currency, for the "Shopping from abroad" chips.
export const COUNTRY_CURRENCY: Record<string, string> = {
  US: 'USD',
  GB: 'GBP',
  CA: 'CAD',
  AU: 'AUD',
  NZ: 'NZD',
  AE: 'AED',
  SA: 'SAR',
  QA: 'QAR',
  KW: 'KWD',
  OM: 'OMR',
  BH: 'BHD',
  SG: 'SGD',
  MY: 'MYR',
  NP: 'NPR',
  BD: 'BDT',
  LK: 'LKR',
  DE: 'EUR',
  FR: 'EUR',
  IE: 'EUR',
  NL: 'EUR',
  IT: 'EUR',
  ES: 'EUR',
};

/** ₹ → another currency at a rate per rupee. */
export function convertFromInr(amount: number, rate: number): number {
  return amount * rate;
}

const formatters = new Map<string, Intl.NumberFormat>();

/**
 * "$3.53", "€151", "CA$20": two decimals under 100, whole units above, as
 * the figure is approximate anyway. Latin digits in both languages, like
 * formatPrice.
 */
export function formatForeign(amount: number, currency: string): string {
  const digits = Math.abs(amount) < 100 ? 2 : 0;
  const key = `${currency}:${digits}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    formatters.set(key, formatter);
  }
  return formatter.format(amount);
}

/** The currency's own name, e.g. "US Dollar", in the page's language. */
export function currencyName(currency: string, language = 'en'): string {
  try {
    return new Intl.DisplayNames([language, 'en'], { type: 'currency' }).of(currency) ?? currency;
  } catch {
    return currency;
  }
}

function readStored(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || HOME_CURRENCY;
  } catch {
    return HOME_CURRENCY;
  }
}

interface CurrencyContextValue {
  /** Whether shoppers can pick a currency now (abroad on, rates loaded). */
  enabled: boolean;
  /** The picked currency, or INR while not enabled or its rate is missing. */
  currency: string;
  setCurrency: (currency: string) => void;
  /** INR first, then every currency with a rate. */
  currencies: string[];
  /** When the rates were last updated (ISO), for the "approximate" note. */
  updatedAt: string | null;
  /** The price converted to the picked currency (no "≈"); null while it is INR. */
  formatApprox: (inr: number) => string | null;
  /** Converted price in any offered currency; null for INR or a missing rate. */
  formatIn: (inr: number, currency: string) => string | null;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const { data: settings } = usePublicSettings();
  const abroad = settings?.international.enabled ?? false;
  const { data } = useQuery({
    queryKey: ['currency', 'rates'] as const,
    queryFn: getExchangeRates,
    enabled: abroad,
    // The backend refreshes them twice a day.
    staleTime: 60 * 60_000,
  });
  const [picked, setPicked] = useState(readStored);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, picked);
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
  }, [picked]);

  const value = useMemo<CurrencyContextValue>(() => {
    const rates = abroad ? (data?.rates ?? {}) : {};
    const codes = Object.keys(rates);
    const enabled = codes.length > 0;
    const currency = enabled && rates[picked] ? picked : HOME_CURRENCY;
    const formatIn = (inr: number, code: string) => {
      const rate = rates[code];
      return code !== HOME_CURRENCY && rate ? formatForeign(convertFromInr(inr, rate), code) : null;
    };
    return {
      enabled,
      currency,
      setCurrency: setPicked,
      currencies: enabled ? [HOME_CURRENCY, ...codes] : [HOME_CURRENCY],
      updatedAt: enabled ? (data?.updatedAt ?? null) : null,
      formatApprox: (inr) => formatIn(inr, currency),
      formatIn,
    };
  }, [abroad, data, picked]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

const FALLBACK: CurrencyContextValue = {
  enabled: false,
  currency: HOME_CURRENCY,
  setCurrency: () => {},
  currencies: [HOME_CURRENCY],
  updatedAt: null,
  formatApprox: () => null,
  formatIn: () => null,
};

/** Outside the provider (isolated component tests) everything stays in rupees. */
export function useCurrency(): CurrencyContextValue {
  return useContext(CurrencyContext) ?? FALLBACK;
}
