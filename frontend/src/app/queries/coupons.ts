import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createCoupon, deleteCoupon, getAdminCoupons, updateCoupon } from '@/app/api/coupons';
import type { CouponPayload } from '@/app/api/types';

export const couponKeys = {
  all: ['coupons'] as const,
};

export function useAdminCoupons() {
  return useQuery({ queryKey: couponKeys.all, queryFn: getAdminCoupons });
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
