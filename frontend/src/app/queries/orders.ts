import type { ToastMeta } from '@/app/lib/toast';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createOrder,
  downloadReceipt,
  getAdminDashboard,
  getAdminOrders,
  getOrderViewCounts,
  getPublicSettings,
  quoteOrder,
  type QuoteOptions,
  resolveAttention,
  resolveReturn,
  updateDeliveryCharge,
  updateOrderStatus,
  updatePayment,
} from '@/app/api/orders';
import type {
  CreateOrderPayload,
  OrderLineInput,
  OrderFilters,
  OrderStatusUpdate,
  PaymentUpdate,
} from '@/app/api/types';
import { CONTENT_STALE_TIME } from '@/app/queries/staleTimes';
import { getMyWelcomeOffer } from '@/app/api/customer';

export const orderKeys = {
  all: ['orders'] as const,
  admin: (filters: OrderFilters) => ['orders', 'admin', filters] as const,
  counts: ['orders', 'counts'] as const,
  dashboard: ['orders', 'dashboard'] as const,
};

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CreateOrderPayload;
      idempotencyKey?: string;
    }) => createOrder(payload, idempotencyKey),
    onSuccess: () => {
      // The new order belongs in "My orders", and its items' stock moved.
      void queryClient.invalidateQueries({ queryKey: ['customer', 'orders'] });
      // A first order uses up the welcome offer.
      void queryClient.invalidateQueries({ queryKey: welcomeOfferKey });
      void queryClient.invalidateQueries({ queryKey: ['books'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

// Re-priced by the server whenever the cart, delivery state or coupon changes.
export function useOrderQuote(items: OrderLineInput[], options: QuoteOptions = {}) {
  return useQuery({
    queryKey: [
      'orders',
      'quote',
      items,
      options.country ?? '',
      options.state ?? '',
      options.couponCode ?? '',
      options.paymentPlan ?? 'prepaid',
      options.giftWrap ?? false,
      options.giftCardCode ?? '',
      options.deliverySpeed ?? 'standard',
    ] as const,
    queryFn: () => quoteOrder(items, options),
    enabled: items.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

export function usePublicSettings() {
  return useQuery({
    queryKey: ['settings', 'public'] as const,
    queryFn: getPublicSettings,
    staleTime: CONTENT_STALE_TIME,
  });
}

/**
 * Whether the shop takes newsletter sign-ups (admin Settings). Off, or until
 * the settings load: the footer form, the checkout box and the account switch
 * don't show, and the policies don't mention it.
 */
export function useNewsletterOpen(): boolean {
  return usePublicSettings().data?.newsletter?.enabled ?? false;
}

/** The signed-in customer's welcome offer (queries the server only when signed in). */
export const welcomeOfferKey = ['customer', 'welcomeOffer'] as const;

export function useMyWelcomeOffer(isSignedIn: boolean) {
  return useQuery({
    queryKey: welcomeOfferKey,
    queryFn: getMyWelcomeOffer,
    enabled: isSignedIn,
    staleTime: CONTENT_STALE_TIME,
  });
}

/** The welcome offer's terms while one is switched on (for the popup and checkout). */
export function useWelcomeOfferTerms() {
  return usePublicSettings().data?.welcomeOffer ?? null;
}

/** Whether gift cards can be bought on the site now; links to them show only then. */
export function useGiftCardsOnSale(): boolean {
  return usePublicSettings().data?.giftCards?.sellOnline ?? false;
}

export function useAdminOrders(filters: OrderFilters) {
  return useQuery({
    queryKey: orderKeys.admin(filters),
    queryFn: ({ signal }) => getAdminOrders(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function useOrderViewCounts() {
  return useQuery({ queryKey: orderKeys.counts, queryFn: getOrderViewCounts });
}

export function useAdminDashboard({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: orderKeys.dashboard, queryFn: getAdminDashboard, enabled });
}

// Every order action can change counts, stock and the dashboard, so refresh
// everything order-related (and the catalog, whose stock may have moved).
function useOrderMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
  toast?: ToastMeta
) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast },
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['books'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useUpdateOrderStatus() {
  return useOrderMutation(
    ({ id, ...body }: { id: string } & OrderStatusUpdate) => updateOrderStatus(id, body),
    'toast.orderStatusUpdated'
  );
}

export function useUpdatePayment() {
  return useOrderMutation(
    ({ id, ...body }: { id: string } & PaymentUpdate) => updatePayment(id, body),
    'toast.paymentUpdated'
  );
}

export function useUpdateDeliveryCharge() {
  return useOrderMutation(({ id, deliveryCharge }: { id: string; deliveryCharge: number }) =>
    // No toast of its own: it only runs just before recording a payment,
    // which shows the toast for both.
    updateDeliveryCharge(id, deliveryCharge)
  );
}

export function useResolveAttention() {
  return useOrderMutation(
    ({ id, ...body }: { id: string; skipStock?: boolean; note?: string }) =>
      resolveAttention(id, body),
    'toast.attentionResolved'
  );
}

export function useResolveReturn() {
  return useOrderMutation(
    ({ id, ...body }: { id: string; decision: 'approved' | 'declined'; note?: string }) =>
      resolveReturn(id, body),
    'toast.returnResolved'
  );
}

export function useDownloadReceipt() {
  return useMutation({ mutationFn: (id: string) => downloadReceipt(id) });
}
