import AppError from '../../common/errors/AppError.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import ValidationError from '../../common/errors/ValidationError.js';
import logger from '../../common/utils/logger.js';
import type { TranslationLanguage } from '../../common/constants/languages.js';
import {
  uploadCoverImageAsset,
  deleteCoverImageAsset,
} from '../../common/services/cover-image.service.js';
import * as galleryRepository from './gallery.repository.js';
import type { GalleryPhotoAttrs } from './gallery.model.js';
import {
  toAdminGalleryPhotoDto,
  toPublicGalleryPhotoDto,
  type AdminGalleryPhotoDto,
  type PublicGalleryPhotoDto,
} from './gallery.mapper.js';
import { GALLERY_IMAGE_PREFIX, GALLERY_MAX_PHOTOS } from './gallery.constants.js';
import type { UpsertGalleryPhotoInput } from './gallery.validators.js';

interface UploadedFile {
  buffer: Buffer;
}

const deleteImageQuietly = async (key: string | null): Promise<void> => {
  if (!key) return;
  try {
    await deleteCoverImageAsset(key);
  } catch (error) {
    logger.error({ key, err: error }, 'Failed to delete R2 object for gallery photo');
  }
};

export const listPublicPhotos = async (
  lang: TranslationLanguage = 'en'
): Promise<PublicGalleryPhotoDto[]> => {
  const photos = await galleryRepository.findAllPhotos();
  return photos.map((photo) => toPublicGalleryPhotoDto(photo, lang));
};

export const listAdminPhotos = async (): Promise<AdminGalleryPhotoDto[]> => {
  const photos = await galleryRepository.findAllPhotos();
  return photos.map(toAdminGalleryPhotoDto);
};

export const createPhoto = async (
  payload: UpsertGalleryPhotoInput,
  file: UploadedFile | undefined
): Promise<AdminGalleryPhotoDto> => {
  if (!file) {
    throw new ValidationError('Validation failed', [
      { path: 'coverImage', msg: 'A photo is required' },
    ]);
  }

  if ((await galleryRepository.countPhotos()) >= GALLERY_MAX_PHOTOS) {
    throw new AppError(
      `The gallery holds at most ${GALLERY_MAX_PHOTOS} photos. Delete one before adding another.`,
      409
    );
  }

  const uploaded = await uploadCoverImageAsset(file.buffer, GALLERY_IMAGE_PREFIX);
  const photo = await galleryRepository.createPhoto({
    caption: payload.caption,
    eventYear: payload.eventYear,
    image: { url: uploaded.url, key: uploaded.key },
  });

  return toAdminGalleryPhotoDto(photo);
};

export const updatePhoto = async (
  id: string,
  payload: UpsertGalleryPhotoInput,
  file: UploadedFile | undefined
): Promise<AdminGalleryPhotoDto> => {
  const existing = await galleryRepository.findById(id);

  if (!existing) {
    throw new NotFoundError('Photo not found');
  }

  const update: Partial<GalleryPhotoAttrs> = { caption: payload.caption };
  const unset: (keyof GalleryPhotoAttrs)[] = [];

  if (payload.eventYear === undefined) {
    unset.push('eventYear');
  } else {
    update.eventYear = payload.eventYear;
  }

  if (file) {
    const uploaded = await uploadCoverImageAsset(file.buffer, GALLERY_IMAGE_PREFIX);
    update.image = { url: uploaded.url, key: uploaded.key };
  }

  const updated = await galleryRepository.updatePhotoById(id, update, unset);

  if (!updated) {
    throw new NotFoundError('Photo not found');
  }

  if (file) {
    await deleteImageQuietly(existing.image.key);
  }

  return toAdminGalleryPhotoDto(updated);
};

export const deletePhoto = async (id: string): Promise<void> => {
  const deleted = await galleryRepository.deletePhotoById(id);

  if (!deleted) {
    throw new NotFoundError('Photo not found');
  }

  await deleteImageQuietly(deleted.image.key);
};
