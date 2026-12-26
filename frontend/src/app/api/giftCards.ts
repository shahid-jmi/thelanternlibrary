import { api } from '@/app/api/client';
import type {
  AdminGiftCard,
  AdminListParams,
  AdminPage,
  CompletedGiftCardPurchase,
  GiftCardPurchasePayload,
  IssueGiftCardPayload,
  PaymentProof,
  StartedGiftCardPurchase,
} from '@/app/api/types';

/** One page of gift cards; the search covers every card. */
export async function getGiftCards(
  params: AdminListParams,
  signal?: AbortSignal
): Promise<AdminPage<AdminGiftCard>> {
  const { data } = await api.get<AdminPage<AdminGiftCard>>('/admin/gift-cards', {
    params: { page: params.page, search: params.search || undefined },
    signal,
  });
  return data;
}

export async function issueGiftCard(payload: IssueGiftCardPayload): Promise<AdminGiftCard> {
  const { data } = await api.post<AdminGiftCard>('/admin/gift-cards', payload);
  return data;
}

export async function setGiftCardActive(id: string, isActive: boolean): Promise<AdminGiftCard> {
  const { data } = await api.patch<AdminGiftCard>(`/admin/gift-cards/${id}`, { isActive });
  return data;
}

export async function resendGiftCard(id: string): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>(`/admin/gift-cards/${id}/resend`);
  return data;
}

export async function startGiftCardPurchase(
  payload: GiftCardPurchasePayload,
  idempotencyKey?: string
): Promise<StartedGiftCardPurchase> {
  const { data } = await api.post<StartedGiftCardPurchase>('/gift-cards/purchases', payload, {
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
  });
  return data;
}

export async function confirmGiftCardPurchase(
  id: string,
  proof: PaymentProof
): Promise<CompletedGiftCardPurchase> {
  const { data } = await api.post<CompletedGiftCardPurchase>(
    `/gift-cards/purchases/${id}/confirm`,
    proof
  );
  return data;
}
