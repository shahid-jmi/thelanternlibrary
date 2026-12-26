import { assertUsableImage, openImage } from './imageInput.js';
import crypto from 'node:crypto';
import { r2 } from '../../config/r2.js';
import env from '../../config/env.js';

const COVER_IMAGE_PREFIX = 'covers';
const MAX_WIDTH_PX = 1200;
const WEBP_QUALITY = 80;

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
}

const processCoverImage = async (buffer: Buffer): Promise<Buffer> =>
  (await openImage(buffer))
    .resize({ width: MAX_WIDTH_PX, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY })
    .toBuffer();

export const uploadCoverImageAsset = async (
  buffer: Buffer,
  prefix: string = COVER_IMAGE_PREFIX
): Promise<UploadedCoverImage> => {
  await assertUsableImage(buffer);
  const processedBuffer = await processCoverImage(buffer);
  const key = `${prefix}/${crypto.randomUUID()}.webp`;

  const { client, sdk } = await r2();
  await client.send(
    new sdk.PutObjectCommand({
      Bucket: env.r2BucketName,
      Key: key,
      Body: processedBuffer,
      ContentType: 'image/webp',
    })
  );

  return { url: `${env.r2PublicUrl}/${key}`, key };
};

export const deleteCoverImageAsset = async (key: string): Promise<void> => {
  const { client, sdk } = await r2();
  await client.send(
    new sdk.DeleteObjectCommand({
      Bucket: env.r2BucketName,
      Key: key,
    })
  );
};
