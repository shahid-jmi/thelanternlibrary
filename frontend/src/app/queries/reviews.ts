import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteMyReview,
  deleteReview,
  getAdminReviews,
  getItemReviews,
  getMyReviewStatus,
  saveMyReview,
  moderateReview,
  type ItemRef,
} from '@/app/api/reviews';
import type { AdminReviewStatus, ReviewPayload } from '@/app/api/types';
import { CATALOG_STALE_TIME } from '@/app/queries/staleTimes';

export const reviewKeys = {
  all: ['reviews'] as const,
  item: (ref: ItemRef, page: number) =>
    ['reviews', 'item', ref.itemType, ref.itemId, page] as const,
  mine: (ref: ItemRef) => ['reviews', 'mine', ref.itemType, ref.itemId] as const,
  admin: (status: AdminReviewStatus, page: number) => ['reviews', 'admin', status, page] as const,
};

// A review changes the item's star rating too, so refresh both.
const invalidateReviewed = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: reviewKeys.all });
  void queryClient.invalidateQueries({ queryKey: ['books'] });
  void queryClient.invalidateQueries({ queryKey: ['products'] });
};

export function useItemReviews(ref: ItemRef, page: number) {
  return useQuery({
    queryKey: reviewKeys.item(ref, page),
    queryFn: () => getItemReviews(ref, page),
    placeholderData: keepPreviousData,
    staleTime: CATALOG_STALE_TIME,
  });
}

/** Only asked when signed in: can this customer review the item, and have they? */
export function useMyReviewStatus(ref: ItemRef, enabled: boolean) {
  return useQuery({
    queryKey: reviewKeys.mine(ref),
    queryFn: () => getMyReviewStatus(ref),
    enabled,
  });
}

export function useSaveMyReview() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: 'toast.reviewSaved' },
    mutationFn: (payload: ReviewPayload) => saveMyReview(payload),
    onSuccess: () => invalidateReviewed(queryClient),
  });
}

export function useDeleteMyReview() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: 'toast.reviewDeleted' },
    mutationFn: deleteMyReview,
    onSuccess: () => invalidateReviewed(queryClient),
  });
}

export function useAdminReviews(status: AdminReviewStatus, page: number) {
  return useQuery({
    queryKey: reviewKeys.admin(status, page),
    queryFn: () => getAdminReviews(status, page),
    placeholderData: keepPreviousData,
  });
}

export function useModerateReview() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: {
      toast: (v: { isHidden?: boolean; isApproved?: boolean }) =>
        v.isApproved
          ? 'toast.reviewApproved'
          : v.isHidden
            ? 'toast.reviewHidden'
            : 'toast.reviewShown',
    },
    mutationFn: ({ id, ...change }: { id: string; isHidden?: boolean; isApproved?: boolean }) =>
      moderateReview(id, change),
    onSuccess: () => invalidateReviewed(queryClient),
  });
}

export function useDeleteReview() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: 'toast.reviewDeleted' },
    mutationFn: deleteReview,
    onSuccess: () => invalidateReviewed(queryClient),
  });
}
