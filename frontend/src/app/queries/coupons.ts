import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createCoupon,
  deleteCoupon,
  getAdminCoupon,
  getAdminCoupons,
  updateCoupon,
} from '@/app/api/coupons';
import type { AdminListParams, CouponPayload } from '@/app/api/types';

export const couponKeys = {
  all: ['coupons'] as const,
};

export function useAdminCoupons(params: AdminListParams) {
  return useQuery({
    queryKey: [...couponKeys.all, 'list', params] as const,
    queryFn: ({ signal }) => getAdminCoupons(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAdminCoupon(id: string | undefined) {
  return useQuery({
    queryKey: [...couponKeys.all, 'one', id ?? ''] as const,
    queryFn: () => getAdminCoupon(id!),
    enabled: Boolean(id),
  });
}

export function useSaveCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: {
      toast: (v: { id?: string }) => (v.id ? 'toast.couponUpdated' : 'toast.couponAdded'),
    },
    mutationFn: ({ id, payload }: { id?: string; payload: CouponPayload }) =>
      id ? updateCoupon(id, payload) : createCoupon(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: couponKeys.all }),
  });
}

export function useDeleteCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: 'toast.couponDeleted' },
    mutationFn: deleteCoupon,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: couponKeys.all }),
  });
}
