import { api } from '@/app/api/client';
import type {
  AdminCustomerPage,
  AdminCustomerSummary,
  AdminOrder,
  Customer,
  CustomerAddressInput,
  CustomerOrder,
  CustomerOrderPage,
  CustomerSession,
  CustomerWelcomeOffer,
  EmailCodeRequired,
  OrderLineInput,
  SavedCart,
  SavedWishlist,
  SignInIntent,
  SocialSignInResult,
  WishlistItemRef,
  ReturnReason,
} from '@/app/api/types';

export async function registerCustomer(payload: {
  email: string;
  password: string;
  name: string;
  phone?: string;
}): Promise<EmailCodeRequired> {
  const { data } = await api.post<EmailCodeRequired>('/customer/register', payload);
  return data;
}

export async function loginCustomer(
  email: string,
  password: string
): Promise<CustomerSession | EmailCodeRequired> {
  const { data } = await api.post<CustomerSession | EmailCodeRequired>('/customer/login', {
    email,
    password,
  });
  return data;
}

/** The 6-digit code from the confirmation email: confirms the email and signs in. */
export async function verifyEmailCode(email: string, code: string): Promise<CustomerSession> {
  const { data } = await api.post<CustomerSession>('/customer/verify-code', { email, code });
  return data;
}

export async function resendEmailCode(email: string): Promise<void> {
  await api.post('/customer/resend-code', { email });
}

export async function signInWithGoogle(
  credential: string,
  intent: SignInIntent
): Promise<SocialSignInResult> {
  const { data } = await api.post<SocialSignInResult>('/customer/google', { credential, intent });
  return data;
}

export async function signInWithFacebook(
  code: string,
  redirectUri: string,
  intent: SignInIntent
): Promise<SocialSignInResult> {
  const { data } = await api.post<SocialSignInResult>('/customer/facebook', {
    code,
    redirectUri,
    intent,
  });
  return data;
}

export async function completeFacebookSignup(
  pendingToken: string,
  email?: string
): Promise<SocialSignInResult> {
  const { data } = await api.post<SocialSignInResult>('/customer/facebook/complete', {
    pendingToken,
    email,
  });
  return data;
}

export async function connectFacebook(code: string, redirectUri: string): Promise<Customer> {
  const { data } = await api.post<Customer>('/customer/facebook/connect', { code, redirectUri });
  return data;
}

/** Ends this device's customer session on the server. Never throws. */
export async function logoutCustomerSession(token: string): Promise<void> {
  await api
    .post('/customer/logout', null, { headers: { Authorization: `Bearer ${token}` } })
    .catch(() => undefined);
}

export async function getMe(): Promise<Customer> {
  const { data } = await api.get<Customer>('/customer/me');
  return data;
}

export async function updateProfile(payload: {
  name: string;
  phone: string;
  cartReminders?: boolean;
}): Promise<Customer> {
  const { data } = await api.patch<Customer>('/customer/me', payload);
  return data;
}

export async function verifyEmail(token: string): Promise<Customer> {
  const { data } = await api.post<Customer>('/customer/verify-email', { token });
  return data;
}

export async function requestCustomerPasswordReset(email: string): Promise<void> {
  await api.post('/customer/forgot-password', { email });
}

export async function resetCustomerPassword(token: string, newPassword: string): Promise<void> {
  await api.post('/customer/reset-password', { token, newPassword });
}

export interface DeletedAccount {
  emailed: boolean;
  ordersKept: number;
  reviewsDeleted: number;
  reviewsKept: number;
}

/** Deletes the signed-in account: its password, or (without one) its email typed out. */
export async function deleteMyAccount(input: {
  password?: string;
  confirmEmail?: string;
  deleteReviews: boolean;
}): Promise<DeletedAccount> {
  const { data } = await api.post<DeletedAccount>('/customer/delete-account', input);
  return data;
}

export async function changeCustomerPassword(
  currentPassword: string | undefined,
  newPassword: string
): Promise<CustomerSession> {
  const { data } = await api.post<CustomerSession>('/customer/change-password', {
    currentPassword,
    newPassword,
  });
  return data;
}

export async function addAddress(payload: CustomerAddressInput): Promise<Customer> {
  const { data } = await api.post<Customer>('/customer/addresses', payload);
  return data;
}

export async function updateAddress(id: string, payload: CustomerAddressInput): Promise<Customer> {
  const { data } = await api.put<Customer>(`/customer/addresses/${id}`, payload);
  return data;
}

export async function deleteAddress(id: string): Promise<Customer> {
  const { data } = await api.delete<Customer>(`/customer/addresses/${id}`);
  return data;
}

export async function getMyOrders(page: number): Promise<CustomerOrderPage> {
  const { data } = await api.get<CustomerOrderPage>('/customer/orders', { params: { page } });
  return data;
}

export async function getMyOrder(id: string): Promise<CustomerOrder> {
  const { data } = await api.get<CustomerOrder>(`/customer/orders/${id}`);
  return data;
}

export async function cancelMyOrder(id: string, reason?: string): Promise<CustomerOrder> {
  const { data } = await api.post<CustomerOrder>(`/customer/orders/${id}/cancel`, {
    reason: reason || undefined,
  });
  return data;
}

export async function requestReturn(
  id: string,
  body: { reason: ReturnReason; details: string }
): Promise<CustomerOrder> {
  const { data } = await api.post<CustomerOrder>(`/customer/orders/${id}/return`, body);
  return data;
}

export async function downloadMyReceipt(id: string): Promise<Blob> {
  const { data } = await api.get<Blob>(`/customer/orders/${id}/receipt`, {
    responseType: 'blob',
  });
  return data;
}

export async function getAdminCustomers(
  params: {
    search?: string;
    page: number;
  },
  signal?: AbortSignal
): Promise<AdminCustomerPage> {
  const { data } = await api.get<AdminCustomerPage>('/admin/customers', {
    params: Object.fromEntries(Object.entries(params).filter(([, value]) => value)),
    signal,
  });
  return data;
}

export async function getAdminCustomer(
  id: string
): Promise<AdminCustomerSummary & { orders: AdminOrder[] }> {
  const { data } = await api.get<AdminCustomerSummary & { orders: AdminOrder[] }>(
    `/admin/customers/${id}`
  );
  return data;
}

export interface DeletedCustomer {
  ordersKept: number;
  reviewsDeleted: number;
  reviewsKept: number;
  emailed: boolean;
}

/** Super admin only. Orders are kept (unlinked); reviews only go when asked. */
export async function deleteAdminCustomer(
  id: string,
  deleteReviews: boolean
): Promise<DeletedCustomer> {
  const { data } = await api.delete<DeletedCustomer>(`/admin/customers/${id}`, {
    params: deleteReviews ? { deleteReviews: true } : {},
  });
  return data;
}

export async function getSavedCart(): Promise<SavedCart> {
  const { data } = await api.get<SavedCart>('/customer/cart');
  return data;
}

export async function saveCart(items: OrderLineInput[]): Promise<SavedCart> {
  const { data } = await api.put<SavedCart>('/customer/cart', { items });
  return data;
}

export async function getSavedWishlist(): Promise<SavedWishlist> {
  const { data } = await api.get<SavedWishlist>('/customer/wishlist');
  return data;
}

export async function saveWishlist(items: WishlistItemRef[]): Promise<SavedWishlist> {
  const { data } = await api.put<SavedWishlist>('/customer/wishlist', { items });
  return data;
}

export async function unsubscribeFromCartReminders(token: string): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>('/customer/cart-reminders/unsubscribe', {
    token,
  });
  return data;
}

/** Whether the signed-in customer's next order can have the welcome offer, and its code. */
export async function getMyWelcomeOffer(): Promise<CustomerWelcomeOffer> {
  const { data } = await api.get<CustomerWelcomeOffer>('/customer/welcome-offer');
  return data;
}
