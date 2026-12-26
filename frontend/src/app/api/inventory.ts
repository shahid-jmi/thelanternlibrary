import { api } from '@/app/api/client';
import type {
  AdminPage,
  InventoryFilter,
  InventoryItem,
  ItemType,
  StockAdjustment,
  StockMovement,
} from '@/app/api/types';

export async function getInventory(
  filters: {
    status: InventoryFilter;
    itemType?: ItemType;
    search?: string;
    page: number;
  },
  signal?: AbortSignal
): Promise<AdminPage<InventoryItem>> {
  const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
  const { data } = await api.get<AdminPage<InventoryItem>>('/admin/inventory', { params, signal });
  return data;
}

export async function adjustStock(
  itemType: ItemType,
  id: string,
  adjustment: StockAdjustment
): Promise<InventoryItem> {
  const { data } = await api.post<InventoryItem>(
    `/admin/inventory/${itemType}/${id}/adjustments`,
    adjustment
  );
  return data;
}

export async function getStockMovements(itemType: ItemType, id: string): Promise<StockMovement[]> {
  const { data } = await api.get<StockMovement[]>(`/admin/inventory/${itemType}/${id}/movements`);
  return data;
}
