import logger from '../../common/utils/logger.js';
import { fetchInrRates } from './currency.client.js';
import { BASE_CURRENCY, DISPLAY_CURRENCIES } from './currency.constants.js';
import ExchangeRates, { type ExchangeRatesAttrs } from './exchangeRates.model.js';

export interface ExchangeRatesDto {
  base: typeof BASE_CURRENCY;
  // When the provider last updated the rates (ISO). null when there are none.
  updatedAt: string | null;
  // One rupee in each display currency, in DISPLAY_CURRENCIES order. Empty
  // when rates have never been fetched: the storefront then shows rupees only.
  rates: Record<string, number>;
}

const DOC_ID = 'inr';
// The provider updates once a day; asking twice a day keeps us within a day.
const REFRESH_AFTER_MS = 12 * 60 * 60 * 1000;
// Each container also keeps them in memory, to spare MongoDB on every request.
const MEMORY_TTL_MS = 60 * 60 * 1000;
// After a failed fetch, wait this long before trying the provider again.
const FAILURE_RETRY_MS = 15 * 60 * 1000;

let memory: { dto: ExchangeRatesDto; until: number } | null = null;
let inFlight: Promise<ExchangeRatesDto> | null = null;

const toDto = (doc: Pick<ExchangeRatesAttrs, 'rates' | 'updatedAt'> | null): ExchangeRatesDto => {
  const rates: Record<string, number> = {};
  if (doc) {
    for (const code of DISPLAY_CURRENCIES) {
      const rate = doc.rates[code];
      if (typeof rate === 'number' && rate > 0) rates[code] = rate;
    }
  }
  return {
    base: BASE_CURRENCY,
    updatedAt: doc && Object.keys(rates).length > 0 ? doc.updatedAt.toISOString() : null,
    rates,
  };
};

const load = async (): Promise<{ dto: ExchangeRatesDto; ttl: number }> => {
  const stored = await ExchangeRates.findById(DOC_ID).lean<ExchangeRatesAttrs>().exec();
  if (stored && Date.now() - stored.fetchedAt.getTime() < REFRESH_AFTER_MS) {
    return { dto: toDto(stored), ttl: MEMORY_TTL_MS };
  }

  try {
    const fetched = await fetchInrRates();
    const doc = { ...fetched, fetchedAt: new Date() };
    await ExchangeRates.updateOne({ _id: DOC_ID }, { $set: doc }, { upsert: true }).exec();
    return { dto: toDto(doc), ttl: MEMORY_TTL_MS };
  } catch (error) {
    logger.error({ err: error }, 'Failed to fetch exchange rates');
    // Stale rates beat none: they are labelled approximate anyway.
    return { dto: toDto(stored), ttl: FAILURE_RETRY_MS };
  }
};

// Never throws: with no rates the storefront simply shows rupees.
export const getExchangeRates = async (): Promise<ExchangeRatesDto> => {
  if (memory && Date.now() < memory.until) return memory.dto;

  inFlight ??= load()
    .then(({ dto, ttl }) => {
      memory = { dto, until: Date.now() + ttl };
      return dto;
    })
    .catch((error: unknown) => {
      logger.error({ err: error }, 'Failed to load exchange rates');
      const dto = memory?.dto ?? toDto(null);
      memory = { dto, until: Date.now() + FAILURE_RETRY_MS };
      return dto;
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
};

export const resetExchangeRatesCacheForTests = (): void => {
  memory = null;
  inFlight = null;
};
