import { api } from '@/app/api/client';
import type { AdminCoupon, AdminListParams, AdminPage, CouponPayload } from '@/app/api/types';

/** One page of coupons; the search covers every coupon. */
export async function getAdminCoupons(
  params: AdminListParams,
  signal?: AbortSignal
): Promise<AdminPage<AdminCoupon>> {
  const { data } = await api.get<AdminPage<AdminCoupon>>('/admin/coupons', {
    params: { page: params.page, search: params.search || undefined },
    signal,
  });
  if (!Array.isArray(data?.items)) {
    throw new Error(
      'The coupons API did not return a list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

/** One coupon, for its edit form. */
export async function getAdminCoupon(id: string): Promise<AdminCoupon> {
  const { data } = await api.get<AdminCoupon>(`/admin/coupons/${id}`);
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
