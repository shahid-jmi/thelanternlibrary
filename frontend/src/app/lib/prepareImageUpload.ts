// Turns whatever photo an admin picks (often an iPhone HEIC, often several MB,
// sometimes with no type at all or an AVIF/GIF saved from the web) into a
// small JPG/PNG/WEBP the upload endpoints accept. The backend's sharp build
// can't decode HEIC, so conversion has to happen here in the browser. The
// backend still resizes to 1200px wide and re-encodes to WebP, so nothing is
// lost by shrinking before upload.

import { MAX_UPLOAD_TOTAL_BYTES } from './uploadLimit';
import { MAX_ITEM_IMAGES } from '@/app/api/types';

// A product or book saves up to MAX_ITEM_IMAGES photos in one request, which
// may be at most MAX_UPLOAD_TOTAL_BYTES (Lambda's limit). So each photo gets
// an equal share, minus room for the text fields. Well under the backend's
// 2MB per-file limit (uploadCoverImage.ts / uploadItemImages.ts).
const FORM_FIELDS_ALLOWANCE_BYTES = 200 * 1024;
export const PER_IMAGE_TARGET_BYTES = Math.floor(
  (MAX_UPLOAD_TOTAL_BYTES - FORM_FIELDS_ALLOWANCE_BYTES) / MAX_ITEM_IMAGES
);

// A single-photo upload (category cover, gallery item) has the whole request
// to itself, so it gets the backend's full per-file limit and keeps the most
// quality. Must stay in sync with MAX_FILE_SIZE_BYTES in
// backend/src/common/middleware/uploadCoverImage.ts.
export const SINGLE_IMAGE_TARGET_BYTES = 2 * 1024 * 1024;

const UPLOADABLE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Tried in order until the result fits the target. The backend keeps at most
// 1200px of width (1600px tall for a 3:4 photo); the first step keeps some
// headroom above that for single photos, later steps trade size for fit.
const ATTEMPTS = [
  { maxDimension: 2000, quality: 0.92 },
  { maxDimension: 1600, quality: 0.85 },
  { maxDimension: 1600, quality: 0.7 },
  { maxDimension: 1200, quality: 0.7 },
  { maxDimension: 1000, quality: 0.6 },
];

export class UnsupportedImageError extends Error {}

const isHeic = (file: File) =>
  /^image\/hei[cf](-sequence)?$/i.test(file.type) || /\.hei[cf]$/i.test(file.name);

const baseName = (name: string) => name.replace(/\.[^.]+$/, '') || 'image';

const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

const encode = async (
  bitmap: ImageBitmap,
  maxDimension: number,
  quality: number
): Promise<Blob> => {
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');

  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  // WebP keeps transparency (stickers, logos). Browsers that can't encode it
  // hand back a PNG instead, so fall back to JPEG on a white background.
  const webp = await canvasToBlob(canvas, 'image/webp', quality);
  if (webp?.type === 'image/webp') return webp;

  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const jpeg = await canvasToBlob(canvas, 'image/jpeg', quality);
  if (!jpeg) throw new Error('Could not encode image');
  return jpeg;
};

/** Something the browser can draw: decoded natively, or HEIC via heic-to. */
async function decode(file: File): Promise<ImageBitmap> {
  if (isHeic(file)) {
    try {
      // Loaded on demand: the decoder is large and only admins picking a
      // HEIC photo ever need it.
      const { heicTo } = await import('heic-to');
      const jpeg = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.92 });
      return await createImageBitmap(jpeg);
    } catch {
      // Safari can often open HEIC itself; try that before giving up.
    }
  }
  try {
    return await createImageBitmap(file);
  } catch {
    // Not a picture this browser can open, whatever its name or type says.
    throw new UnsupportedImageError(file.type || file.name);
  }
}

export async function prepareImageForUpload(
  file: File,
  maxBytes: number = PER_IMAGE_TARGET_BYTES
): Promise<File> {
  // Phones sometimes send no type (or a nonstandard one like image/jpg), so
  // only refuse things that say outright they are not images; anything else
  // is judged by whether it actually decodes.
  if (file.type && !file.type.startsWith('image/') && !isHeic(file)) {
    throw new UnsupportedImageError(file.type);
  }
  if (UPLOADABLE_TYPES.includes(file.type) && file.size <= maxBytes) {
    return file;
  }

  const bitmap = await decode(file);
  try {
    let blob: Blob | null = null;
    for (const { maxDimension, quality } of ATTEMPTS) {
      blob = await encode(bitmap, maxDimension, quality);
      if (blob.size <= maxBytes) break;
    }
    if (!blob) throw new Error('Could not encode image');
    const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
    return new File([blob], `${baseName(file.name)}.${extension}`, { type: blob.type });
  } finally {
    bitmap.close();
  }
}
