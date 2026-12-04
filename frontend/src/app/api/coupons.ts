import { api } from '@/app/api/client';
import type { AdminCoupon, CouponPayload } from '@/app/api/types';

export async function getAdminCoupons(): Promise<AdminCoupon[]> {
  const { data } = await api.get<AdminCoupon[]>('/admin/coupons');
  if (!Array.isArray(data)) {
    throw new Error(
      'The coupons API did not return a list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

export async function createCoupon(payload: CouponPayload): Promise<AdminCoupon> {
  const { data } = await api.post<AdminCoupon>('/admin/coupons', payload);
  return data;
}

export async function updateCoupon(id: string, payload: CouponPayload): Promise<AdminCoupon> {
  const { data } = await api.put<AdminCoupon>(`/admin/coupons/${id}`, payload);
  return data;
}

export async function deleteCoupon(id: string): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/admin/coupons/${id}`);
  return data;
}
