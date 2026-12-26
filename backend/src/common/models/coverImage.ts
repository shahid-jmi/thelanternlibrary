import { Schema } from 'mongoose';

/**
 * A category or gallery photo. `url` is the large copy (1200px); `thumbUrl`
 * the small one (480px) for tiles and cards. Photos uploaded before small
 * copies existed have none until scripts/backfillCoverThumbs.ts has run;
 * the API then sends the large one in both places.
 */
export interface CoverImage {
  url: string;
  key: string | null;
  thumbUrl?: string | null;
  thumbKey?: string | null;
}

/** A photo as the API sends it: always with a small copy to show. */
export interface CoverImageDto {
  url: string;
  key: string | null;
  thumbUrl: string;
}

export const coverImageSchema = new Schema<CoverImage>(
  {
    url: { type: String, required: true },
    key: { type: String, default: null },
    thumbUrl: { type: String, default: null },
    thumbKey: { type: String, default: null },
  },
  { _id: false }
);

export const toCoverImageDto = (image: CoverImage): CoverImageDto => ({
  url: image.url,
  key: image.key,
  thumbUrl: image.thumbUrl || image.url,
});
