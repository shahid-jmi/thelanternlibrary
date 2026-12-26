import type { Types } from 'mongoose';
import type { LocalizedText } from '../../common/models/localizedText.js';
import { toCoverImageDto, type CoverImageDto } from '../../common/models/coverImage.js';
import type { TranslationLanguage } from '../../common/constants/languages.js';
import { getLocalizedField } from '../../common/utils/localize.js';
import type { GalleryPhotoLean } from './gallery.model.js';

export interface PublicGalleryPhotoDto {
  _id: Types.ObjectId;
  caption: string;
  eventYear: number | null;
  image: CoverImageDto;
}

export interface AdminGalleryPhotoDto {
  _id: Types.ObjectId;
  caption: LocalizedText;
  eventYear: number | null;
  image: CoverImageDto;
  createdAt: Date;
  updatedAt: Date;
}

export const toPublicGalleryPhotoDto = (
  photo: GalleryPhotoLean,
  lang: TranslationLanguage = 'en'
): PublicGalleryPhotoDto => ({
  _id: photo._id,
  caption: getLocalizedField(photo.caption, lang),
  eventYear: photo.eventYear ?? null,
  image: toCoverImageDto(photo.image),
});

export const toAdminGalleryPhotoDto = (photo: GalleryPhotoLean): AdminGalleryPhotoDto => ({
  _id: photo._id,
  caption: photo.caption,
  eventYear: photo.eventYear ?? null,
  image: toCoverImageDto(photo.image),
  createdAt: photo.createdAt,
  updatedAt: photo.updatedAt,
});
