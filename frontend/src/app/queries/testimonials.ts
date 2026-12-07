import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createTestimonial,
  deleteTestimonial,
  getAdminTestimonials,
  getTestimonials,
  updateTestimonial,
} from '@/app/api/testimonials';
import type { TestimonialPayload } from '@/app/api/types';
import { CONTENT_STALE_TIME } from '@/app/queries/staleTimes';

export const testimonialKeys = {
  all: ['testimonials'] as const,
  public: (lang: string) => ['testimonials', 'public', lang] as const,
  admin: ['testimonials', 'admin'] as const,
};

export function useTestimonials(lang: string) {
  return useQuery({
    queryKey: testimonialKeys.public(lang),
    queryFn: () => getTestimonials(lang),
    staleTime: CONTENT_STALE_TIME,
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
    meta: {
      toast: (v: { id?: string }) => (v.id ? 'toast.testimonialUpdated' : 'toast.testimonialAdded'),
    },
    mutationFn: ({ id, payload }: { id?: string; payload: TestimonialPayload }) =>
      id ? updateTestimonial(id, payload) : createTestimonial(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: testimonialKeys.all }),
  });
}

export function useDeleteTestimonial() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: 'toast.testimonialDeleted' },
    mutationFn: deleteTestimonial,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: testimonialKeys.all }),
  });
}
