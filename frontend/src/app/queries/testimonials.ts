import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createTestimonial,
  deleteTestimonial,
  getAdminTestimonials,
  getTestimonials,
  updateTestimonial,
} from '@/app/api/testimonials';
import type { TestimonialPayload } from '@/app/api/types';

export const testimonialKeys = {
  all: ['testimonials'] as const,
  public: (lang: string) => ['testimonials', 'public', lang] as const,
  admin: ['testimonials', 'admin'] as const,
};

export function useTestimonials(lang: string) {
  return useQuery({
    queryKey: testimonialKeys.public(lang),
    queryFn: () => getTestimonials(lang),
  });
}

export function useAdminTestimonials() {
  return useQuery({
    queryKey: testimonialKeys.admin,
    queryFn: getAdminTestimonials,
  });
}

export function useSaveTestimonial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: TestimonialPayload }) =>
      id ? updateTestimonial(id, payload) : createTestimonial(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: testimonialKeys.all }),
  });
}

export function useDeleteTestimonial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteTestimonial,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: testimonialKeys.all }),
  });
}
