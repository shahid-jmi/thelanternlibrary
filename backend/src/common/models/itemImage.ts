import { Schema, type Types } from 'mongoose';

// Books and products hold up to this many photos; the first is the cover.
export const MAX_ITEM_IMAGES = 5;

/**
 * One photo of a book or product, stored three times in R2:
 *   url / key             — large (1200px wide), for wide and retina screens
 *   mediumUrl / mediumKey — medium (800px wide), what most phones pick for
 *                           the detail-page photo
 *   thumbUrl / thumbKey   — small (480px wide), for cards, thumbnails and the cart
 * Keys are null for images not stored in our bucket (old external URLs).
 * Photos saved before the medium copy existed have none until
 * scripts/backfillCoverThumbs.ts has run; the API then sends the large one.
 */
export interface ItemImage {
  _id: Types.ObjectId;
  url: string;
  key: string | null;
  mediumUrl?: string | null;
  mediumKey?: string | null;
  thumbUrl: string;
  thumbKey: string | null;
}

export const itemImageSchema = new Schema<ItemImage>({
  url: { type: String, required: true },
  key: { type: String, default: null },
  mediumUrl: { type: String, default: null },
  mediumKey: { type: String, default: null },
  thumbUrl: { type: String, required: true },
  thumbKey: { type: String, default: null },
});

export const itemImagesField = {
  type: [itemImageSchema],
  default: [],
  validate: {
    validator: (images: unknown[]) => images.length <= MAX_ITEM_IMAGES,
    message: `At most ${MAX_ITEM_IMAGES} images`,
  },
};
