import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createCategory,
  deleteCategory,
  getAdminCategories,
  getCategories,
  getCategoryBySlug,
  updateCategory,
} from '@/app/api/categories';
import type { CategoryPayload } from '@/app/api/types';
import { productKeys } from '@/app/queries/products';
import { CONTENT_STALE_TIME } from '@/app/queries/staleTimes';

export const categoryKeys = {
  all: ['categories'] as const,
  public: (lang: string) => ['categories', 'public', lang] as const,
  detail: (slug: string, lang: string) => ['categories', 'detail', slug, lang] as const,
  admin: ['categories', 'admin'] as const,
};

export function useCategories(lang: string) {
  return useQuery({
    queryKey: categoryKeys.public(lang),
    queryFn: () => getCategories(lang),
    staleTime: CONTENT_STALE_TIME,
  });
}

/**
 * What to call a product's category on a card: its tagline, which says what
 * the thing is ("Phone covers"), else its name ("Kashmir in Your Palm").
 * Products carry only the category's name, so the tagline comes from the
 * category list the nav menu already loads.
 */
export function useCategoryLabel(category: { slug: string; name: string }, lang: string) {
  const { data } = useCategories(lang);
  return data?.find((item) => item.slug === category.slug)?.tagline || category.name;
}

export function useCategory(slug: string | undefined, lang: string) {
  return useQuery({
    queryKey: categoryKeys.detail(slug ?? '', lang),
    queryFn: () => getCategoryBySlug(slug!, lang),
    enabled: Boolean(slug),
    staleTime: CONTENT_STALE_TIME,
  });
}

export function useAdminCategories() {
  return useQuery({
    queryKey: categoryKeys.admin,
    queryFn: getAdminCategories,
  });
}

interface SaveCategoryInput {
  id?: string;
  payload: CategoryPayload;
  coverImageFile: File | null;
}

export function useSaveCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: {
      toast: (v: { id?: string }) => (v.id ? 'toast.categoryUpdated' : 'toast.categoryAdded'),
    },
    mutationFn: ({ id, payload, coverImageFile }: SaveCategoryInput) =>
      id ? updateCategory(id, payload, coverImageFile) : createCategory(payload, coverImageFile),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryKeys.all });
      // Category names/active flags are embedded in product listings.
      queryClient.invalidateQueries({ queryKey: productKeys.all });
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: 'toast.categoryDeleted' },
    mutationFn: deleteCategory,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
  });
}
