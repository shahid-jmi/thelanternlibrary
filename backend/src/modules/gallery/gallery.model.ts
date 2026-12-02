import mongoose, { Schema, type Types } from 'mongoose';
import { localizedTextSchema, type LocalizedText } from '../../common/models/localizedText.js';
import { coverImageSchema, type CoverImage } from '../../common/models/coverImage.js';

export interface GalleryPhotoAttrs {
  image: CoverImage;
  // Event name shown under the print, e.g. "Srinagar Book Fair".
  caption: LocalizedText;
  eventYear?: number;
}

export interface GalleryPhotoLean extends GalleryPhotoAttrs {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const galleryPhotoSchema = new Schema<GalleryPhotoAttrs>(
  {
    image: { type: coverImageSchema, required: true },
    caption: { type: localizedTextSchema, required: true },
    eventYear: { type: Number },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

galleryPhotoSchema.index({ createdAt: -1 });

const GalleryPhoto = mongoose.model('GalleryPhoto', galleryPhotoSchema);

export default GalleryPhoto;
