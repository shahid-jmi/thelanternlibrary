import { api } from '@/app/api/client';
import type {
  AdminGiftCard,
  CompletedGiftCardPurchase,
  GiftCardPurchasePayload,
  IssueGiftCardPayload,
  PaymentProof,
  StartedGiftCardPurchase,
} from '@/app/api/types';

export async function getGiftCards(): Promise<AdminGiftCard[]> {
  const { data } = await api.get<AdminGiftCard[]>('/admin/gift-cards');
  return Array.isArray(data) ? data : [];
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

// ── Buying on the site ──

export async function startGiftCardPurchase(
  payload: GiftCardPurchasePayload
): Promise<StartedGiftCardPurchase> {
  const { data } = await api.post<StartedGiftCardPurchase>('/gift-cards/purchases', payload);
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
