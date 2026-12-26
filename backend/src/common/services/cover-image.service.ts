import { assertUsableImage, openImage } from './imageInput.js';
import crypto from 'node:crypto';
import { r2 } from '../../config/r2.js';
import env from '../../config/env.js';
import type { CoverImage } from '../models/coverImage.js';
import logger from '../utils/logger.js';
import PendingImageDeletion from './imageDeletion.model.js';

const COVER_IMAGE_PREFIX = 'covers';
const MAX_WIDTH_PX = 1200;
const WEBP_QUALITY = 80;
// The small copy, for tiles and cards (as for book and product photos).
const THUMB_WIDTH_PX = 480;
const THUMB_QUALITY = 72;
// Every upload gets a fresh random file name and is never overwritten, so
// browsers may keep each file for a year. A changed photo is a new file.
const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';

// Shown for a book, product or category with no photo: the lantern image in
// the storefront's public folder (frontend/public/placeholder-cover.png),
// served from the shop's own site.
const PLACEHOLDER_PATH = '/placeholder-cover.png';
export const PLACEHOLDER_COVER_URL = new URL(PLACEHOLDER_PATH, env.frontendUrl).href;

// The placeholder used before the lantern image; older categories and items
// may still have it saved.
const OLD_PLACEHOLDER_URL = 'https://placehold.co/400x600/e2e8f0/64748b?text=No+Cover+Available';

// True for any placeholder address, old or new, and from any environment
// (the site address differs between local, dev and production).
export const isPlaceholderCover = (url: string | null | undefined): boolean => {
  if (!url) return false;
  if (url === PLACEHOLDER_COVER_URL || url === OLD_PLACEHOLDER_URL) return true;
  try {
    return new URL(url).pathname === PLACEHOLDER_PATH;
  } catch {
    return false;
  }
};

export interface UploadedCoverImage {
  url: string;
  key: string;
  thumbUrl: string;
  thumbKey: string;
}

const processCoverImage = async (buffer: Buffer): Promise<Buffer> =>
  (await openImage(buffer))
    .resize({ width: MAX_WIDTH_PX, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY })
    .toBuffer();

/** The small copy of a photo (uploads, and the backfill script). */
export const makeCoverThumb = async (buffer: Buffer): Promise<Buffer> =>
  (await openImage(buffer))
    .resize({ width: THUMB_WIDTH_PX, withoutEnlargement: true })
    .webp({ quality: THUMB_QUALITY })
    .toBuffer();

/** The small copy's key, beside the large one: covers/<id>.webp → covers/<id>-thumb.webp. */
export const coverThumbKeyFor = (key: string): string => key.replace(/\.webp$/, '') + '-thumb.webp';

export const putCoverWebp = async (body: Buffer, key: string): Promise<string> => {
  const { client, sdk } = await r2();
  await client.send(
    new sdk.PutObjectCommand({
      Bucket: env.r2BucketName,
      Key: key,
      Body: body,
      ContentType: 'image/webp',
      CacheControl: IMMUTABLE_CACHE,
    })
  );
  return `${env.r2PublicUrl}/${key}`;
};

/** Saves one uploaded photo as a large and a small WebP in R2. */
export const uploadCoverImageAsset = async (
  buffer: Buffer,
  prefix: string = COVER_IMAGE_PREFIX
): Promise<UploadedCoverImage> => {
  await assertUsableImage(buffer);
  const key = `${prefix}/${crypto.randomUUID()}.webp`;
  const thumbKey = coverThumbKeyFor(key);
  const [large, small] = await Promise.all([processCoverImage(buffer), makeCoverThumb(buffer)]);
  const [url, thumbUrl] = await Promise.all([
    putCoverWebp(large, key),
    putCoverWebp(small, thumbKey),
  ]);
  return { url, key, thumbUrl, thumbKey };
};

/** The R2 files behind a saved photo: the large copy and, if made, the small one. */
export const coverImageKeys = (image: CoverImage | null | undefined): string[] =>
  [image?.key, image?.thumbKey].filter((key): key is string => Boolean(key));

/** Deletes one R2 file now. Only the image-cleanup job calls it. */
export const deleteCoverImageAsset = async (key: string): Promise<void> => {
  const { client, sdk } = await r2();
  await client.send(
    new sdk.DeleteObjectCommand({
      Bucket: env.r2BucketName,
      Key: key,
    })
  );
};

// Replaced and removed photos stay in R2 this long before they are deleted,
// so one removed by mistake can still be put back.
export const IMAGE_DELETE_DELAY_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
// A run that fails to delete a file tries it again this much later.
const RETRY_AFTER_MS = 60 * 60 * 1000;

/**
 * Marks R2 files for deletion in 30 days instead of deleting them now. A file
 * already waiting keeps its original date. Never throws: a photo change must
 * not fail because of its old file (the failure is logged).
 */
export const scheduleImageDeletion = async (keys: string[], now = new Date()): Promise<void> => {
  const unique = [...new Set(keys.filter(Boolean))];
  if (unique.length === 0) return;
  const deleteAfter = new Date(now.getTime() + IMAGE_DELETE_DELAY_DAYS * DAY_MS);
  try {
    await PendingImageDeletion.bulkWrite(
      unique.map((key) => ({
        updateOne: {
          filter: { _id: key },
          update: { $setOnInsert: { deleteAfter } },
          upsert: true,
        },
      }))
    );
  } catch (error) {
    logger.error({ err: error, keys: unique }, 'Failed to schedule R2 photo deletion');
  }
};

/**
 * The image-cleanup job: deletes R2 files whose 30 days have passed. Each
 * file is claimed first, so overlapping runs delete it once; one that fails
 * is tried again an hour later. Returns how many were deleted.
 */
export const deleteDueImages = async (now = new Date(), batchSize = 200): Promise<number> => {
  const due = await PendingImageDeletion.find({ deleteAfter: { $lte: now } })
    .sort({ deleteAfter: 1 })
    .limit(batchSize)
    .lean()
    .exec();
  let deleted = 0;
  for (const { _id: key, deleteAfter } of due) {
    const claimed = await PendingImageDeletion.updateOne(
      { _id: key, deleteAfter },
      { $set: { deleteAfter: new Date(now.getTime() + RETRY_AFTER_MS) } }
    ).exec();
    if (claimed.modifiedCount === 0) continue;
    try {
      await deleteCoverImageAsset(key);
      await PendingImageDeletion.deleteOne({ _id: key }).exec();
      deleted += 1;
    } catch (error) {
      logger.error({ err: error, key }, 'Failed to delete R2 photo; trying again later');
    }
  }
  return deleted;
};
