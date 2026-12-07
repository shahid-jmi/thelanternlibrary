import { api } from '@/app/api/client';
import type {
  AdminReview,
  AdminReviewPage,
  AdminReviewStatus,
  ItemReviewPage,
  ItemType,
  MyReviewStatus,
  PublicReview,
  ReviewPayload,
} from '@/app/api/types';

export interface ItemRef {
  itemType: ItemType;
  itemId: string;
}

export async function getItemReviews(ref: ItemRef, page = 1): Promise<ItemReviewPage> {
  const { data } = await api.get<ItemReviewPage>('/reviews', { params: { ...ref, page } });
  return data;
}

export async function getMyReviewStatus(ref: ItemRef): Promise<MyReviewStatus> {
  const { data } = await api.get<MyReviewStatus>('/customer/reviews/mine', { params: ref });
  return data;
}

export async function saveMyReview(payload: ReviewPayload): Promise<PublicReview> {
  const { data } = await api.put<PublicReview>('/customer/reviews', payload);
  return data;
}

export async function deleteMyReview(id: string): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/customer/reviews/${id}`);
  return data;
}

export async function getAdminReviews(
  status: AdminReviewStatus,
  page: number
): Promise<AdminReviewPage> {
  const { data } = await api.get<AdminReviewPage>('/admin/reviews', {
    params: { status, page },
  });
  return data;
}

export async function moderateReview(
  id: string,
  change: { isHidden?: boolean; isApproved?: boolean }
): Promise<AdminReview> {
  const { data } = await api.patch<AdminReview>(`/admin/reviews/${id}`, change);
  return data;
}

export async function deleteReview(id: string): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/admin/reviews/${id}`);
  return data;
}
