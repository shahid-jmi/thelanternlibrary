import { api } from '@/app/api/client';
import type { ItemType } from '@/app/api/types';

export async function subscribeToStockAlert(payload: {
  itemType: ItemType;
  itemId: string;
  email: string;
}): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>('/stock-alerts', payload);
  return data;
}
