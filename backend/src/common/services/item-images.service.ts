import { assertUsableImage, openImage } from './imageInput.js';
import crypto from 'node:crypto';
import { Types } from 'mongoose';
import { r2 } from '../../config/r2.js';
import env from '../../config/env.js';
import logger from '../utils/logger.js';
import { fieldError } from '../errors/ValidationError.js';
import { MAX_ITEM_IMAGES, type ItemImage } from '../models/itemImage.js';
import {
  PLACEHOLDER_COVER_URL,
  deleteCoverImageAsset,
  isPlaceholderCover,
} from './cover-image.service.js';

// Large: sharp enough to inspect a book cover or print on a laptop screen.
// Small: cards (~200px wide, ~400px on retina), thumbnails and the cart.
const LARGE_WIDTH_PX = 1200;
const LARGE_QUALITY = 80;
// Medium: the detail-page photo on a phone (about 380px shown, ~2-3x screens).
const MEDIUM_WIDTH_PX = 800;
const MEDIUM_QUALITY = 78;
const THUMB_WIDTH_PX = 480;
const THUMB_QUALITY = 72;

export interface ItemImageDto {
  _id: string;
  url: string;
  /** The 800px copy, or the large one for photos that don't have it yet. */
  mediumUrl: string;
  thumbUrl: string;
}

/** The cover as API responses expose it (first image, or the placeholder). */
export interface CoverDto {
  url: string;
  mediumUrl: string;
  thumbUrl: string;
  key: string | null;
}

interface WithImages {
  images?: ItemImage[];
  // Single image from before multi-image support; read until migrated.
  coverImage?: { url: string; key: string | null } | null;
}

const LEGACY_ID = 'legacy';

/**
 * The item's images, oldest documents included: one still holding only the
 * old single `coverImage` reads as a one-image list (its large image doubles
 * as the thumbnail until the migration script makes a real one).
 */
export const imagesOf = (item: WithImages): ItemImage[] => {
  if (item.images && item.images.length > 0) return item.images;
  const legacy = item.coverImage;
  if (!legacy?.url || isPlaceholderCover(legacy.url)) return [];
  return [
    {
      _id: LEGACY_ID as unknown as Types.ObjectId,
      url: legacy.url,
      key: legacy.key ?? null,
      mediumUrl: null,
      mediumKey: null,
      thumbUrl: legacy.url,
      thumbKey: null,
    },
  ];
};

export const toImageDtos = (item: WithImages): ItemImageDto[] =>
  imagesOf(item).map((image) => ({
    _id: image._id.toString(),
    url: image.url,
    mediumUrl: image.mediumUrl || image.url,
    thumbUrl: image.thumbUrl,
  }));

export const coverOf = (item: WithImages): CoverDto => {
  const [first] = imagesOf(item);
  return first
    ? {
        url: first.url,
        mediumUrl: first.mediumUrl || first.url,
        thumbUrl: first.thumbUrl,
        key: first.key,
      }
    : {
        url: PLACEHOLDER_COVER_URL,
        mediumUrl: PLACEHOLDER_COVER_URL,
        thumbUrl: PLACEHOLDER_COVER_URL,
        key: null,
      };
};

// Pixel-limited, so a decompression bomb can't exhaust memory.
const sharpOf = openImage;

const putWebp = async (body: Buffer, key: string): Promise<void> => {
  const { client, sdk } = await r2();
  await client.send(
    new sdk.PutObjectCommand({
      Bucket: env.r2BucketName,
      Key: key,
      Body: body,
      ContentType: 'image/webp',
      // Each upload gets a fresh random key, so the file never changes.
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );
};

/** Makes the small copy from an image buffer (used by uploads and the migration). */
export const makeThumb = async (buffer: Buffer): Promise<Buffer> =>
  (await sharpOf(buffer))
    .rotate()
    .resize({ width: THUMB_WIDTH_PX, withoutEnlargement: true })
    .webp({ quality: THUMB_QUALITY })
    .toBuffer();

/** The medium copy (uploads, and the backfill script). */
export const makeMedium = async (buffer: Buffer): Promise<Buffer> =>
  (await sharpOf(buffer))
    .rotate()
    .resize({ width: MEDIUM_WIDTH_PX, withoutEnlargement: true })
    .webp({ quality: MEDIUM_QUALITY })
    .toBuffer();

/** The medium copy's key, beside the large one: books/<id>.webp → books/<id>-800.webp. */
export const mediumKeyFor = (key: string): string => key.replace(/\.webp$/, '') + '-800.webp';

export const uploadMedium = async (buffer: Buffer, key: string) => {
  const mediumKey = mediumKeyFor(key);
  await putWebp(await makeMedium(buffer), mediumKey);
  return { mediumKey, mediumUrl: `${env.r2PublicUrl}/${mediumKey}` };
};

export const uploadThumb = async (buffer: Buffer, prefix: string, id: string) => {
  const thumbKey = `${prefix}/${id}-thumb.webp`;
  await putWebp(await makeThumb(buffer), thumbKey);
  return { thumbKey, thumbUrl: `${env.r2PublicUrl}/${thumbKey}` };
};

/** Saves one uploaded photo as a large, a medium and a small WebP in R2. */
export const uploadItemImage = async (buffer: Buffer, prefix: string): Promise<ItemImage> => {
  await assertUsableImage(buffer);
  const id = crypto.randomUUID();
  const key = `${prefix}/${id}.webp`;
  const large = await (
    await sharpOf(buffer)
  )
    .rotate()
    .resize({ width: LARGE_WIDTH_PX, withoutEnlargement: true })
    .webp({ quality: LARGE_QUALITY })
    .toBuffer();
  const [, medium, thumb] = await Promise.all([
    putWebp(large, key),
    uploadMedium(buffer, key),
    uploadThumb(buffer, prefix, id),
  ]);
  return {
    _id: new Types.ObjectId(),
    url: `${env.r2PublicUrl}/${key}`,
    key,
    mediumUrl: medium.mediumUrl,
    mediumKey: medium.mediumKey,
    thumbUrl: thumb.thumbUrl,
    thumbKey: thumb.thumbKey,
  };
};

/** Deletes every copy of each image from R2; failures are logged, not thrown. */
export const deleteItemImagesQuietly = async (images: ItemImage[]): Promise<void> => {
  const keys = images
    .flatMap((image) => [image.key, image.mediumKey, image.thumbKey])
    .filter(Boolean) as string[];
  await Promise.all(
    [...new Set(keys)].map(async (key) => {
      try {
        await deleteCoverImageAsset(key);
      } catch (error) {
        logger.error({ key, err: error }, 'Failed to delete R2 image object');
      }
    })
  );
};

/** "existing:<id>" keeps a current image; "new:<n>" is the n-th uploaded file. */
export type ImageOrderToken = string;

export interface ImagePlan {
  /** Final order: existing images to keep, and indexes of files to upload. */
  slots: ({ kind: 'existing'; image: ItemImage } | { kind: 'new'; fileIndex: number })[];
  /** Current images no longer wanted — delete from R2 after saving. */
  removed: ItemImage[];
}

/**
 * Works out the final image list from the admin form. Without an order,
 * current images stay as they are and new files are appended.
 */
export const planImages = (
  current: ItemImage[],
  fileCount: number,
  order: ImageOrderToken[] | undefined
): ImagePlan => {
  const tokens = order ?? [
    ...current.map((image) => `existing:${image._id.toString()}`),
    ...Array.from({ length: fileCount }, (_, index) => `new:${index}`),
  ];

  const byId = new Map(current.map((image) => [image._id.toString(), image]));
  const usedIds = new Set<string>();
  const usedFiles = new Set<number>();
  const slots: ImagePlan['slots'] = [];

  for (const token of tokens) {
    const [kind, value = ''] = token.split(':');
    if (kind === 'existing' && byId.has(value) && !usedIds.has(value)) {
      usedIds.add(value);
      slots.push({ kind: 'existing', image: byId.get(value)! });
    } else if (kind === 'new' && Number(value) < fileCount && !usedFiles.has(Number(value))) {
      usedFiles.add(Number(value));
      slots.push({ kind: 'new', fileIndex: Number(value) });
    } else {
      throw fieldError('imageOrder', `Unknown or repeated image "${token}"`);
    }
  }

  if (slots.length > MAX_ITEM_IMAGES) {
    throw fieldError('images', `At most ${MAX_ITEM_IMAGES} images`);
  }

  return {
    slots,
    removed: current.filter((image) => !usedIds.has(image._id.toString())),
  };
};

/**
 * Uploads the new files a plan needs and returns the final image list, with
 * the images to delete once the document is saved. If an upload fails, the
 * ones that did succeed are cleaned up before the error is rethrown.
 */
export const applyImagePlan = async (
  plan: ImagePlan,
  files: { buffer: Buffer }[],
  prefix: string
): Promise<{ images: ItemImage[]; uploaded: ItemImage[] }> => {
  const uploaded: ItemImage[] = [];
  try {
    const images: ItemImage[] = [];
    for (const slot of plan.slots) {
      if (slot.kind === 'existing') {
        // The legacy single image gets a real id once it's saved as a list.
        images.push(
          slot.image._id.toString() === LEGACY_ID
            ? { ...slot.image, _id: new Types.ObjectId() }
            : slot.image
        );
      } else {
        const file = files[slot.fileIndex];
        if (!file) throw new Error(`Missing uploaded file ${slot.fileIndex}`);
        const image = await uploadItemImage(file.buffer, prefix);
        uploaded.push(image);
        images.push(image);
      }
    }
    return { images, uploaded };
  } catch (error) {
    await deleteItemImagesQuietly(uploaded);
    throw error;
  }
};
