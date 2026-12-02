import { api } from '@/app/api/client';
import type { AdminTestimonial, PublicTestimonial, TestimonialPayload } from '@/app/api/types';

export async function getTestimonials(lang: string): Promise<PublicTestimonial[]> {
  const { data } = await api.get<PublicTestimonial[]>('/testimonials', { params: { lang } });
  if (!Array.isArray(data)) {
    throw new Error(
      'The testimonials API did not return a list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

export async function getAdminTestimonials(): Promise<AdminTestimonial[]> {
  const { data } = await api.get<AdminTestimonial[]>('/admin/testimonials');
  if (!Array.isArray(data)) {
    throw new Error(
      'The admin testimonials API did not return a list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

export async function createTestimonial(payload: TestimonialPayload): Promise<AdminTestimonial> {
  const { data } = await api.post<AdminTestimonial>('/admin/testimonials', payload);
  return data;
}

export async function updateTestimonial(
  id: string,
  payload: TestimonialPayload
): Promise<AdminTestimonial> {
  const { data } = await api.put<AdminTestimonial>(`/admin/testimonials/${id}`, payload);
  return data;
}

export async function deleteTestimonial(id: string): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/admin/testimonials/${id}`);
  return data;
}
