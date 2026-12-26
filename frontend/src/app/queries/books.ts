import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  createBook,
  deleteBook,
  getAdminBook,
  getAdminBooks,
  type AdminBookFilters,
  getBook,
  getBooks,
  getRelatedBooks,
  toggleAvailability,
  toggleFeatured,
  updateBook,
} from '@/app/api/books';
import type { ImageUpload, BookFilters, BookPayload } from '@/app/api/types';
import { CATALOG_STALE_TIME } from '@/app/queries/staleTimes';

export const bookKeys = {
  all: ['books'] as const,
  public: (filters: BookFilters) => ['books', 'public', filters] as const,
  catalog: (filters: BookFilters) => ['books', 'catalog', filters] as const,
  detail: (id: string, lang: string) => ['books', 'detail', id, lang] as const,
  admin: ['books', 'admin'] as const,
};

export function useBooks(filters: BookFilters) {
  return useQuery({
    queryKey: bookKeys.public(filters),
    queryFn: ({ signal }) => getBooks(filters, signal),
    placeholderData: keepPreviousData,
    staleTime: CATALOG_STALE_TIME,
  });
}

/**
 * The catalogue grid: pages are fetched one after another ("Load more") and
 * kept together, so the shopper's place survives as they scroll. Changing a
 * filter changes the key and starts again from page 1.
 */
export function useBookCatalog(filters: Omit<BookFilters, 'page'>) {
  return useInfiniteQuery({
    queryKey: bookKeys.catalog(filters),
    queryFn: ({ pageParam, signal }) => getBooks({ ...filters, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
    placeholderData: keepPreviousData,
    staleTime: CATALOG_STALE_TIME,
  });
}

export function useBook(id: string | undefined, lang: string) {
  return useQuery({
    queryKey: bookKeys.detail(id ?? '', lang),
    queryFn: () => getBook(id!, lang),
    enabled: Boolean(id),
    staleTime: CATALOG_STALE_TIME,
  });
}

export function useRelatedBooks(id: string | undefined, lang: string) {
  return useQuery({
    queryKey: ['books', 'related', id ?? '', lang] as const,
    queryFn: () => getRelatedBooks(id!, lang),
    enabled: Boolean(id),
    staleTime: CATALOG_STALE_TIME,
  });
}

export function useAdminBooks(filters: AdminBookFilters) {
  return useQuery({
    queryKey: [...bookKeys.admin, 'list', filters] as const,
    queryFn: ({ signal }) => getAdminBooks(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAdminBook(id: string | undefined) {
  return useQuery({
    queryKey: [...bookKeys.admin, 'one', id ?? ''] as const,
    queryFn: () => getAdminBook(id!),
    enabled: Boolean(id),
  });
}

interface SaveBookInput {
  id?: string;
  payload: BookPayload;
  images: ImageUpload;
}

export function useSaveBook() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: (v: { id?: string }) => (v.id ? 'toast.bookUpdated' : 'toast.bookAdded') },
    mutationFn: ({ id, payload, images }: SaveBookInput) =>
      id ? updateBook(id, payload, images) : createBook(payload, images),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bookKeys.all }),
  });
}

export function useDeleteBook() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: 'toast.bookDeleted' },
    mutationFn: deleteBook,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bookKeys.all }),
  });
}

export function useToggleAvailability() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: {
      toast: (v: { isAvailable: boolean }) =>
        v.isAvailable ? 'toast.markedAvailable' : 'toast.markedUnavailable',
    },
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) =>
      toggleAvailability(id, isAvailable),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bookKeys.all }),
  });
}

export function useToggleBookFeatured() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: {
      toast: (v: { isFeatured: boolean }) =>
        v.isFeatured ? 'toast.featuredOn' : 'toast.featuredOff',
    },
    mutationFn: ({ id, isFeatured }: { id: string; isFeatured: boolean }) =>
      toggleFeatured(id, isFeatured),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bookKeys.all }),
  });
}
