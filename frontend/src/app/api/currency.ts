import { api } from '@/app/api/client';
import type { ExchangeRates } from '@/app/api/types';

export async function getExchangeRates(): Promise<ExchangeRates> {
  const { data } = await api.get<ExchangeRates>('/currency/rates');
  return {
    base: 'INR',
    updatedAt: data?.updatedAt ?? null,
    rates: data?.rates && typeof data.rates === 'object' ? data.rates : {},
  };
}
