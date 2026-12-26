import { api } from '@/app/api/client';
import type {
  AdminDashboard,
  AdminOrder,
  AdminOrderPage,
  CreateOrderPayload,
  OrderFilters,
  OrderLineInput,
  OrderQuote,
  OrderStatusUpdate,
  OrderView,
  PaymentUpdate,
  PublicOrder,
  PublicSettings,
  PaymentPlan,
  DeliverySpeed,
  CustomerOrder,
  ReturnReason,
  PaymentProof,
  PaymentSession,
} from '@/app/api/types';

function compactParams(params: OrderFilters) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
  );
}

/** Places an order; `idempotencyKey` makes a repeat of it return the same order. */
export async function createOrder(
  payload: CreateOrderPayload,
  idempotencyKey?: string
): Promise<PublicOrder> {
  const { data } = await api.post<PublicOrder>('/orders', payload, {
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
  });
  return data;
}

export async function getAdminOrders(
  filters: OrderFilters,
  signal?: AbortSignal
): Promise<AdminOrderPage> {
  const { data } = await api.get<AdminOrderPage>('/admin/orders', {
    params: compactParams(filters),
    signal,
  });
  if (!data || !Array.isArray(data.orders)) {
    throw new Error(
      'The orders API did not return an order list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

export async function getOrderViewCounts(): Promise<Record<OrderView, number>> {
  const { data } = await api.get<Record<OrderView, number>>('/admin/orders/counts');
  return data;
}

export async function updateOrderStatus(id: string, body: OrderStatusUpdate): Promise<AdminOrder> {
  const { data } = await api.patch<AdminOrder>(`/admin/orders/${id}/status`, body);
  return data;
}

export async function updatePayment(id: string, body: PaymentUpdate): Promise<AdminOrder> {
  const { data } = await api.patch<AdminOrder>(`/admin/orders/${id}/payment`, body);
  return data;
}

export async function updateDeliveryCharge(
  id: string,
  deliveryCharge: number
): Promise<AdminOrder> {
  const { data } = await api.patch<AdminOrder>(`/admin/orders/${id}/delivery-charge`, {
    deliveryCharge,
  });
  return data;
}

export async function resolveAttention(
  id: string,
  body: { skipStock?: boolean; note?: string }
): Promise<AdminOrder> {
  const { data } = await api.post<AdminOrder>(`/admin/orders/${id}/resolve`, body);
  return data;
}

export async function resolveReturn(
  id: string,
  body: { decision: 'approved' | 'declined'; note?: string }
): Promise<AdminOrder> {
  const { data } = await api.post<AdminOrder>(`/admin/orders/${id}/return`, body);
  return data;
}

export async function downloadReceipt(id: string): Promise<Blob> {
  const { data } = await api.get<Blob>(`/admin/orders/${id}/receipt`, { responseType: 'blob' });
  return data;
}

export async function getAdminDashboard(): Promise<AdminDashboard> {
  const { data } = await api.get<AdminDashboard>('/admin/dashboard');
  return data;
}

/** What a quote is priced for, besides the cart lines. */
export interface QuoteOptions {
  /** ISO code; India (the default) needs a state before delivery is priced. */
  country?: string;
  state?: string;
  couponCode?: string;
  paymentPlan?: PaymentPlan;
  giftWrap?: boolean;
  giftCardCode?: string;
  deliverySpeed?: DeliverySpeed;
}

export async function quoteOrder(
  items: OrderLineInput[],
  options: QuoteOptions = {}
): Promise<OrderQuote> {
  const { data } = await api.post<OrderQuote>('/orders/quote', {
    items,
    country: options.country || undefined,
    state: options.state || undefined,
    couponCode: options.couponCode || undefined,
    paymentPlan: options.paymentPlan ?? 'prepaid',
    giftWrap: options.giftWrap ?? false,
    giftCardCode: options.giftCardCode || undefined,
    deliverySpeed: options.deliverySpeed ?? 'standard',
  });
  return data;
}

export async function getPublicSettings(): Promise<PublicSettings> {
  const { data } = await api.get<PublicSettings>('/settings');
  return data;
}

// ── A guest's own order, through the private link (token) ──

export async function getGuestOrder(id: string, token: string): Promise<CustomerOrder> {
  const { data } = await api.get<CustomerOrder>(`/orders/${id}`, { params: { token } });
  return data;
}

export async function cancelGuestOrder(
  id: string,
  token: string,
  reason: string
): Promise<CustomerOrder> {
  const { data } = await api.post<CustomerOrder>(
    `/orders/${id}/cancel`,
    { reason: reason || undefined },
    { params: { token } }
  );
  return data;
}

export async function requestGuestReturn(
  id: string,
  token: string,
  body: { reason: ReturnReason; details: string }
): Promise<CustomerOrder> {
  const { data } = await api.post<CustomerOrder>(`/orders/${id}/return`, body, {
    params: { token },
  });
  return data;
}

export async function downloadGuestReceipt(id: string, token: string): Promise<Blob> {
  const { data } = await api.get<Blob>(`/orders/${id}/receipt`, {
    params: { token },
    responseType: 'blob',
  });
  return data;
}

// ── Paying online ──

export async function getPaymentSession(id: string, token?: string): Promise<PaymentSession> {
  const { data } = await api.get<PaymentSession>(`/orders/${id}/payment`, {
    params: token ? { token } : {},
  });
  return data;
}

export async function confirmPayment(
  id: string,
  proof: PaymentProof,
  token?: string
): Promise<CustomerOrder> {
  const { data } = await api.post<CustomerOrder>(`/orders/${id}/payment/confirm`, proof, {
    params: token ? { token } : {},
  });
  return data;
}
