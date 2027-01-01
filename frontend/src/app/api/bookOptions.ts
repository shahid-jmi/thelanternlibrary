import { api } from '@/app/api/client';
import type {
  AdminBookOption,
  AdminBookOptions,
  BookOptionPayload,
  NewBookOptionPayload,
  PublicBookOptions,
} from '@/app/api/types';

const checked = <T extends { genres: unknown; languages: unknown }>(data: T, what: string): T => {
  if (!data || !Array.isArray(data.genres) || !Array.isArray(data.languages)) {
    throw new Error(
      `The ${what} API did not return the genre and language lists. Check VITE_API_URL or start the backend server.`
    );
  }
  return data;
};

export async function getBookOptions(lang: string): Promise<PublicBookOptions> {
  const { data } = await api.get<PublicBookOptions>('/book-options', { params: { lang } });
  return checked(data, 'book options');
}

export async function getAdminBookOptions(): Promise<AdminBookOptions> {
  const { data } = await api.get<AdminBookOptions>('/admin/book-options');
  return checked(data, 'admin book options');
}

export async function createBookOption(payload: NewBookOptionPayload): Promise<AdminBookOption> {
  const { data } = await api.post<AdminBookOption>('/admin/book-options', payload);
  return data;
}

export async function updateBookOption(
  id: string,
  payload: BookOptionPayload
): Promise<AdminBookOption> {
  const { data } = await api.put<AdminBookOption>(`/admin/book-options/${id}`, payload);
  return data;
}

export async function deleteBookOption(id: string): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/admin/book-options/${id}`);
  return data;
}
