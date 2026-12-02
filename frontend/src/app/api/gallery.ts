import { api } from '@/app/api/client';
import type { AdminGalleryPhoto, GalleryPhotoPayload, PublicGalleryPhoto } from '@/app/api/types';

export async function getGalleryPhotos(lang: string): Promise<PublicGalleryPhoto[]> {
  const { data } = await api.get<PublicGalleryPhoto[]>('/gallery', { params: { lang } });
  if (!Array.isArray(data)) {
    throw new Error(
      'The gallery API did not return a photo list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

export async function getAdminGalleryPhotos(): Promise<AdminGalleryPhoto[]> {
  const { data } = await api.get<AdminGalleryPhoto[]>('/admin/gallery');
  if (!Array.isArray(data)) {
    throw new Error(
      'The admin gallery API did not return a photo list. Check VITE_API_URL or start the backend server.'
    );
  }
  return data;
}

function buildGalleryFormData(payload: GalleryPhotoPayload, imageFile: File | null): FormData {
  const formData = new FormData();
  formData.append('caption', JSON.stringify(payload.caption));
  // An empty value clears the year on update.
  formData.append('eventYear', payload.eventYear === null ? '' : String(payload.eventYear));
  if (imageFile) {
    formData.append('coverImage', imageFile);
  }
  return formData;
}

export async function createGalleryPhoto(
  payload: GalleryPhotoPayload,
  imageFile: File | null
): Promise<AdminGalleryPhoto> {
  const { data } = await api.post<AdminGalleryPhoto>(
    '/admin/gallery',
    buildGalleryFormData(payload, imageFile)
  );
  return data;
}

export async function updateGalleryPhoto(
  id: string,
  payload: GalleryPhotoPayload,
  imageFile: File | null
): Promise<AdminGalleryPhoto> {
  const { data } = await api.put<AdminGalleryPhoto>(
    `/admin/gallery/${id}`,
    buildGalleryFormData(payload, imageFile)
  );
  return data;
}

export async function deleteGalleryPhoto(id: string): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/admin/gallery/${id}`);
  return data;
}
