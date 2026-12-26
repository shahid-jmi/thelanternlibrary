import { api } from '@/app/api/client';

export type NewsletterStatus = 'subscribed' | 'unsubscribed';
export type NewsletterSource = 'footer' | 'checkout' | 'account';

export interface AdminSubscriber {
  _id: string;
  email: string;
  name: string;
  source: NewsletterSource;
  status: NewsletterStatus;
  subscribedAt: string;
  unsubscribedAt: string | null;
}

export interface SubscriberPage {
  subscribers: AdminSubscriber[];
  total: number;
  page: number;
  pageSize: number;
  counts: { subscribed: number; unsubscribed: number };
}

export async function subscribeToNewsletter(email: string): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>('/newsletter/subscribe', { email });
  return data;
}

export async function unsubscribeFromNewsletter(token: string): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>('/newsletter/unsubscribe', { token });
  return data;
}

export async function getMyNewsletter(): Promise<{ subscribed: boolean }> {
  const { data } = await api.get<{ subscribed: boolean }>('/customer/newsletter');
  return data;
}

export async function setMyNewsletter(subscribed: boolean): Promise<{ subscribed: boolean }> {
  const { data } = await api.put<{ subscribed: boolean }>('/customer/newsletter', { subscribed });
  return data;
}

export async function getSubscribers(
  params: {
    status: NewsletterStatus | 'all';
    search?: string;
    page: number;
  },
  signal?: AbortSignal
): Promise<SubscriberPage> {
  const { data } = await api.get<SubscriberPage>('/admin/newsletter', {
    params: { ...params, search: params.search || undefined },
    signal,
  });
  return data;
}

export async function exportSubscribersCsv(): Promise<Blob> {
  const { data } = await api.get<Blob>('/admin/newsletter/export.csv', { responseType: 'blob' });
  return data;
}

export async function deleteSubscriber(id: string): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/admin/newsletter/${id}`);
  return data;
}
