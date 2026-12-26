import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  createProduct,
  deleteProduct,
  getAdminProduct,
  getAdminProducts,
  type AdminProductFilters,
  getProduct,
  getProducts,
  getRelatedProducts,
  toggleProductAvailability,
  toggleProductFeatured,
  updateProduct,
} from '@/app/api/products';
import type { ImageUpload, ProductFilters, ProductPayload } from '@/app/api/types';
import { CATALOG_STALE_TIME } from '@/app/queries/staleTimes';

export const productKeys = {
  all: ['products'] as const,
  public: (filters: ProductFilters) => ['products', 'public', filters] as const,
  catalog: (filters: ProductFilters) => ['products', 'catalog', filters] as const,
  detail: (id: string, lang: string) => ['products', 'detail', id, lang] as const,
  admin: ['products', 'admin'] as const,
};

export function useProducts(filters: ProductFilters) {
  return useQuery({
    queryKey: productKeys.public(filters),
    queryFn: ({ signal }) => getProducts(filters, signal),
    placeholderData: keepPreviousData,
    staleTime: CATALOG_STALE_TIME,
  });
}

/**
 * A category's grid: pages fetched one after another ("Load more") and kept
 * together. Changing a filter or the sort starts again from page 1.
 */
export function useProductCatalog(filters: Omit<ProductFilters, 'page'>) {
  return useInfiniteQuery({
    queryKey: productKeys.catalog(filters),
    queryFn: ({ pageParam, signal }) => getProducts({ ...filters, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
    placeholderData: keepPreviousData,
    staleTime: CATALOG_STALE_TIME,
  });
}

export function useRelatedProducts(id: string | undefined, lang: string) {
  return useQuery({
    queryKey: ['products', 'related', id ?? '', lang] as const,
    queryFn: () => getRelatedProducts(id!, lang),
    enabled: Boolean(id),
    staleTime: CATALOG_STALE_TIME,
  });
}

export function useProduct(id: string | undefined, lang: string) {
  return useQuery({
    queryKey: productKeys.detail(id ?? '', lang),
    queryFn: () => getProduct(id!, lang),
    enabled: Boolean(id),
    staleTime: CATALOG_STALE_TIME,
  });
}

export function useAdminProducts(filters: AdminProductFilters) {
  return useQuery({
    queryKey: [...productKeys.admin, 'list', filters] as const,
    queryFn: ({ signal }) => getAdminProducts(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAdminProduct(id: string | undefined) {
  return useQuery({
    queryKey: [...productKeys.admin, 'one', id ?? ''] as const,
    queryFn: () => getAdminProduct(id!),
    enabled: Boolean(id),
  });
}

interface SaveProductInput {
  id?: string;
  payload: ProductPayload;
  images: ImageUpload;
}

export function useSaveProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: (v: { id?: string }) => (v.id ? 'toast.productUpdated' : 'toast.productAdded') },
    mutationFn: ({ id, payload, images }: SaveProductInput) =>
      id ? updateProduct(id, payload, images) : createProduct(payload, images),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productKeys.all }),
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: 'toast.productDeleted' },
    mutationFn: deleteProduct,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productKeys.all }),
  });
}

export function useToggleProductAvailability() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: {
      toast: (v: { isAvailable: boolean }) =>
        v.isAvailable ? 'toast.markedAvailable' : 'toast.markedUnavailable',
    },
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) =>
      toggleProductAvailability(id, isAvailable),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productKeys.all }),
  });
}

export function useToggleProductFeatured() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: {
      toast: (v: { isFeatured: boolean }) =>
        v.isFeatured ? 'toast.featuredOn' : 'toast.featuredOff',
    },
    mutationFn: ({ id, isFeatured }: { id: string; isFeatured: boolean }) =>
      toggleProductFeatured(id, isFeatured),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productKeys.all }),
  });
}
