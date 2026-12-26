import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { GALLERY_MAX_PHOTOS, type AdminGalleryPhoto } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminGalleryPhotos, useDeleteGalleryPhoto } from '@/app/queries/gallery';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import StatusMessage from '@/app/components/StatusMessage';
import { Button, EditLink } from '@/app/components/ui';
import AddLink from '@/app/components/admin/AddLink';
import EmptyPanel from '@/app/components/admin/EmptyPanel';
import RetryMessage from '@/app/components/RetryMessage';
import { thumbOf } from '@/app/lib/coverImage';

/**
 * Event photos for the About page. Shown as a grid of thumbnails rather than
 * a table, since the photo itself is what the admin is managing.
 */
export default function GalleryPanel() {
  const { t } = useTranslation();
  const [actionError, setActionError] = useState('');
  const { confirm, dialog } = useConfirm();

  const photosQuery = useAdminGalleryPhotos();
  const deletePhoto = useDeleteGalleryPhoto();

  const photos = photosQuery.data ?? [];
  const isFull = photos.length >= GALLERY_MAX_PHOTOS;
  const loadError = photosQuery.isError ? getErrorMessage(photosQuery.error) : '';

  const confirmedDelete = useConfirmedDelete(deletePhoto, confirm, setActionError);
  const removePhoto = (photo: AdminGalleryPhoto) =>
    confirmedDelete(photo._id, `${t('admin.dashboard.delete')} "${photo.caption.en}"?`);

  return (
    <section>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm opacity-70">
          {t('admin.gallery.count', { count: photos.length, max: GALLERY_MAX_PHOTOS })}
        </p>
        {isFull ? (
          <Button disabled>
            <Plus className="h-4 w-4" />
            {t('admin.gallery.add')}
          </Button>
        ) : (
          <AddLink to="/admin/gallery/new">{t('admin.gallery.add')}</AddLink>
        )}
      </div>
      <p className="mb-6 text-sm italic opacity-70">
        {isFull ? t('admin.gallery.full') : t('admin.gallery.hint')}
      </p>

      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {loadError && (
        <RetryMessage
          message={loadError}
          onRetry={() => void photosQuery.refetch()}
          retrying={photosQuery.isFetching}
        />
      )}

      {!photosQuery.isPending && !loadError && photos.length === 0 && (
        <EmptyPanel
          icon={ImagePlus}
          action={<AddLink to="/admin/gallery/new">{t('admin.gallery.add')}</AddLink>}
        >
          {t('admin.gallery.empty')}
        </EmptyPanel>
      )}

      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {photos.map((photo) => (
          <li key={photo._id} className="overflow-hidden rounded-sm border border-border bg-card">
            <img
              src={thumbOf(photo.image)}
              alt={photo.caption.en}
              className="aspect-[4/3] w-full object-cover"
              loading="lazy"
            />
            <div className="p-4">
              <p className="truncate">{photo.caption.en}</p>
              <p className="mt-0.5 text-sm italic opacity-65">
                {photo.eventYear ?? t('admin.gallery.noYear')}
              </p>
              <div className="mt-4 flex gap-2">
                <EditLink to={`/admin/gallery/${photo._id}/edit`} />
                <Button variant="destructive-outline" size="sm" onClick={() => removePhoto(photo)}>
                  <Trash2 className="h-4 w-4" />
                  {t('admin.dashboard.delete')}
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {dialog}
    </section>
  );
}
