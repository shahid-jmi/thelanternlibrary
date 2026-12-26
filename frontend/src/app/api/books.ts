import { api } from '@/app/api/client';
import type {
  AdminBook,
  AdminListParams,
  AdminPage,
  BookFilters,
  BookPayload,
  ImageUpload,
  PublicBook,
  PublicBookPage,
  PublicProduct,
} from '@/app/api/types';

function compactParams(params: BookFilters) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
  );
}

export async function getBooks(
  filters: BookFilters,
  signal?: AbortSignal
): Promise<PublicBookPage> {
  const { data } = await api.get<PublicBookPage>('/books', {
    params: compactParams(filters),
    signal,
  });
  if (!data || !Array.isArray(data.books)) {
    throw new Error(
      'The books API did not return a book list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

export async function getBook(id: string, lang: string): Promise<PublicBook> {
  const { data } = await api.get<PublicBook>(`/books/${id}`, { params: { lang } });
  if (!data || Array.isArray(data) || typeof data !== 'object') {
    throw new Error(
      'The book API did not return a book. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

export async function getRelatedBooks(id: string, lang: string): Promise<PublicBook[]> {
  const { data } = await api.get<PublicBook[]>(`/books/${id}/related`, { params: { lang } });
  return Array.isArray(data) ? data : [];
}

export interface AdminBookFilters extends AdminListParams {
  genre?: string;
  status?: string;
}

/** One page of the admin's books; search and filters cover every book. */
export async function getAdminBooks(
  filters: AdminBookFilters,
  signal?: AbortSignal
): Promise<AdminPage<AdminBook>> {
  const { data } = await api.get<AdminPage<AdminBook>>('/admin/books', {
    params: {
      page: filters.page,
      search: filters.search || undefined,
      genre: filters.genre || undefined,
      status: filters.status && filters.status !== 'all' ? filters.status : undefined,
    },
    signal,
  });
  if (!Array.isArray(data?.items)) {
    throw new Error(
      'The admin books API did not return a book list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

/** One book, for its edit form. */
export async function getAdminBook(id: string): Promise<AdminBook> {
  const { data } = await api.get<AdminBook>(`/admin/books/${id}`);
  return data;
}

function buildBookFormData(payload: BookPayload, images: ImageUpload): FormData {
  const formData = new FormData();
  formData.append('title', JSON.stringify(payload.title));
  formData.append('description', JSON.stringify(payload.description));
  formData.append('author', payload.author);
  formData.append('price', String(payload.price));
  formData.append('slug', payload.slug);
  // Blank clears the sale price.
  formData.append(
    'compareAtPrice',
    payload.compareAtPrice === null ? '' : String(payload.compareAtPrice)
  );
  formData.append('genre', payload.genre);
  formData.append('language', payload.language);
  formData.append('isAvailable', String(payload.isAvailable));
  formData.append('isFeatured', String(payload.isFeatured));
  formData.append('stock', payload.stock === null ? '' : String(payload.stock));
  formData.append(
    'lowStockThreshold',
    payload.lowStockThreshold === null ? '' : String(payload.lowStockThreshold)
  );
  formData.append('shippingClass', payload.shippingClass ?? '');
  // Always sent, so removing or reordering photos is saved too.
  formData.append('imageOrder', JSON.stringify(images.order));
  for (const file of images.files) {
    formData.append('images', file);
  }
  return formData;
}

export async function createBook(payload: BookPayload, images: ImageUpload): Promise<AdminBook> {
  const { data } = await api.post<AdminBook>('/admin/books', buildBookFormData(payload, images));
  return data;
}

export async function updateBook(
  id: string,
  payload: BookPayload,
  images: ImageUpload
): Promise<AdminBook> {
  const { data } = await api.put<AdminBook>(
    `/admin/books/${id}`,
    buildBookFormData(payload, images)
  );
  return data;
}

export async function deleteBook(id: string): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/admin/books/${id}`);
  return data;
}

export async function toggleAvailability(id: string, isAvailable: boolean): Promise<AdminBook> {
  const { data } = await api.patch<AdminBook>(`/admin/books/${id}/availability`, { isAvailable });
  return data;
}

export async function toggleFeatured(id: string, isFeatured: boolean): Promise<AdminBook> {
  const { data } = await api.patch<AdminBook>(`/admin/books/${id}/featured`, { isFeatured });
  return data;
}

export type LookedUpItem =
  { itemType: 'book'; item: PublicBook } | { itemType: 'product'; item: PublicProduct };

/** Current details for a short list of books/products, in the order asked for. */
export async function getItems(
  refs: Array<{ itemType: 'book' | 'product'; id: string }>,
  lang: string
): Promise<LookedUpItem[]> {
  if (refs.length === 0) return [];
  const { data } = await api.get<LookedUpItem[]>('/catalog/items', {
    params: { items: refs.map((ref) => `${ref.itemType}:${ref.id}`).join(','), lang },
  });
  return Array.isArray(data) ? data : [];
}
