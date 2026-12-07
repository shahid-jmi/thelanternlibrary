import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createGalleryPhoto,
  deleteGalleryPhoto,
  getAdminGalleryPhotos,
  getGalleryPhotos,
  updateGalleryPhoto,
} from '@/app/api/gallery';
import type { GalleryPhotoPayload } from '@/app/api/types';
import { CONTENT_STALE_TIME } from '@/app/queries/staleTimes';

export const galleryKeys = {
  all: ['gallery'] as const,
  public: (lang: string) => ['gallery', 'public', lang] as const,
  admin: ['gallery', 'admin'] as const,
};

export function useGalleryPhotos(lang: string) {
  return useQuery({
    queryKey: galleryKeys.public(lang),
    queryFn: () => getGalleryPhotos(lang),
    staleTime: CONTENT_STALE_TIME,
  });
}

export function useAdminGalleryPhotos() {
  return useQuery({
    queryKey: galleryKeys.admin,
    queryFn: getAdminGalleryPhotos,
  });
}

interface SaveGalleryPhotoInput {
  id?: string;
  payload: GalleryPhotoPayload;
  imageFile: File | null;
}

export function useSaveGalleryPhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: (v: { id?: string }) => (v.id ? 'toast.photoUpdated' : 'toast.photoAdded') },
    mutationFn: ({ id, payload, imageFile }: SaveGalleryPhotoInput) =>
      id ? updateGalleryPhoto(id, payload, imageFile) : createGalleryPhoto(payload, imageFile),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: galleryKeys.all }),
  });
}

export function useDeleteGalleryPhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: 'toast.photoDeleted' },
    mutationFn: deleteGalleryPhoto,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: galleryKeys.all }),
  });
}
