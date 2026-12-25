// Daily exchange rates from ExchangeRate-API's open endpoint (no key needed;
// it asks for the attribution link the storefront shows beside converted
// prices). Rates are per one rupee: price in USD = price in INR × rates.USD.
import { BASE_CURRENCY } from './currency.constants.js';

export const RATES_URL = `https://open.er-api.com/v6/latest/${BASE_CURRENCY}`;
const REQUEST_TIMEOUT_MS = 8_000;

export interface FetchedRates {
  rates: Record<string, number>;
  // When the provider last updated them (not when we asked).
  updatedAt: Date;
}

interface OpenErApiResponse {
  result?: string;
  base_code?: string;
  time_last_update_unix?: number;
  rates?: Record<string, unknown>;
}

export const fetchInrRates = async (): Promise<FetchedRates> => {
  const response = await fetch(RATES_URL, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`Exchange rates request failed with status ${response.status}`);
  }
  const body = (await response.json()) as OpenErApiResponse;
  if (body.result !== 'success' || body.base_code !== BASE_CURRENCY || !body.rates) {
    throw new Error('Exchange rates response was not a success for INR');
  }

  const rates: Record<string, number> = {};
  for (const [code, value] of Object.entries(body.rates)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) rates[code] = value;
  }
  const updatedAt = body.time_last_update_unix
    ? new Date(body.time_last_update_unix * 1000)
    : new Date();
  return { rates, updatedAt };
};
