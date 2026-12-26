import { api } from '@/app/api/client';
import type {
  AdminListParams,
  AdminPage,
  ImageUpload,
  AdminProduct,
  ProductFilters,
  ProductPayload,
  PublicProduct,
  PublicProductPage,
} from '@/app/api/types';

function compactParams(params: ProductFilters) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
  );
}

export async function getProducts(
  filters: ProductFilters,
  signal?: AbortSignal
): Promise<PublicProductPage> {
  const { data } = await api.get<PublicProductPage>('/products', {
    params: compactParams(filters),
    signal,
  });
  if (!data || !Array.isArray(data.products)) {
    throw new Error(
      'The products API did not return a product list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

export async function getProduct(id: string, lang: string): Promise<PublicProduct> {
  const { data } = await api.get<PublicProduct>(`/products/${id}`, { params: { lang } });
  if (!data || Array.isArray(data) || typeof data !== 'object') {
    throw new Error(
      'The product API did not return a product. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

export async function getRelatedProducts(id: string, lang: string): Promise<PublicProduct[]> {
  const { data } = await api.get<PublicProduct[]>(`/products/${id}/related`, {
    params: { lang },
  });
  return Array.isArray(data) ? data : [];
}

export interface AdminProductFilters extends AdminListParams {
  category?: string;
  status?: string;
}

/** One page of the admin's products; search and filters cover every product. */
export async function getAdminProducts(
  filters: AdminProductFilters,
  signal?: AbortSignal
): Promise<AdminPage<AdminProduct>> {
  const { data } = await api.get<AdminPage<AdminProduct>>('/admin/products', {
    params: {
      page: filters.page,
      search: filters.search || undefined,
      category: filters.category || undefined,
      status: filters.status && filters.status !== 'all' ? filters.status : undefined,
    },
    signal,
  });
  if (!Array.isArray(data?.items)) {
    throw new Error(
      'The admin products API did not return a product list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

/** One product, for its edit form. */
export async function getAdminProduct(id: string): Promise<AdminProduct> {
  const { data } = await api.get<AdminProduct>(`/admin/products/${id}`);
  return data;
}

function buildProductFormData(payload: ProductPayload, images: ImageUpload): FormData {
  const formData = new FormData();
  formData.append('name', JSON.stringify(payload.name));
  formData.append('description', JSON.stringify(payload.description));
  formData.append('category', payload.category);
  formData.append('price', String(payload.price));
  formData.append('slug', payload.slug);
  // Blank clears the sale price.
  formData.append(
    'compareAtPrice',
    payload.compareAtPrice === null ? '' : String(payload.compareAtPrice)
  );
  formData.append('isAvailable', String(payload.isAvailable));
  formData.append('isFeatured', String(payload.isFeatured));
  formData.append('stock', payload.stock === null ? '' : String(payload.stock));
  formData.append(
    'lowStockThreshold',
    payload.lowStockThreshold === null ? '' : String(payload.lowStockThreshold)
  );
  formData.append('shippingClass', payload.shippingClass ?? '');
  formData.append('personalizationEnabled', String(payload.personalizationEnabled));
  formData.append('personalizationLabel', JSON.stringify(payload.personalizationLabel));
  // Blank = the default limit.
  formData.append(
    'personalizationMaxLength',
    payload.personalizationMaxLength === null ? '' : String(payload.personalizationMaxLength)
  );
  // Always sent, so removing or reordering photos is saved too.
  formData.append('imageOrder', JSON.stringify(images.order));
  for (const file of images.files) {
    formData.append('images', file);
  }
  return formData;
}

export async function createProduct(
  payload: ProductPayload,
  images: ImageUpload
): Promise<AdminProduct> {
  const { data } = await api.post<AdminProduct>(
    '/admin/products',
    buildProductFormData(payload, images)
  );
  return data;
}

export async function updateProduct(
  id: string,
  payload: ProductPayload,
  images: ImageUpload
): Promise<AdminProduct> {
  const { data } = await api.put<AdminProduct>(
    `/admin/products/${id}`,
    buildProductFormData(payload, images)
  );
  return data;
}

export async function deleteProduct(id: string): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/admin/products/${id}`);
  return data;
}

export async function toggleProductAvailability(
  id: string,
  isAvailable: boolean
): Promise<AdminProduct> {
  const { data } = await api.patch<AdminProduct>(`/admin/products/${id}/availability`, {
    isAvailable,
  });
  return data;
}

export async function toggleProductFeatured(
  id: string,
  isFeatured: boolean
): Promise<AdminProduct> {
  const { data } = await api.patch<AdminProduct>(`/admin/products/${id}/featured`, {
    isFeatured,
  });
  return data;
}
