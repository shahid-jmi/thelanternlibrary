import ValidationError from '../errors/ValidationError.js';

// A 2 MB file can still be a 16,000 × 16,000 picture once decoded (a solid
// colour compresses to almost nothing), which is enough to run a Lambda out
// of memory. 40 megapixels is far above any photo the admin form sends (it
// shrinks them to 2000px), and well within what a container can decode.
export const MAX_INPUT_PIXELS = 40_000_000;

const UNREADABLE = 'That file is not a JPG, PNG or WEBP image we can read';
const TOO_LARGE = 'That image is too large. Use a photo under 40 megapixels.';

// sharp (a native library) loads on the first upload, not at cold start.
const loadSharp = async () => (await import('sharp')).default;

/** sharp, refusing to decode anything over the pixel limit. */
export const openImage = async (buffer: Buffer) =>
  (await loadSharp())(buffer, { limitInputPixels: MAX_INPUT_PIXELS });

/**
 * Reads only the image header, before any decoding: refuses files that
 * aren't really images (the browser's MIME type is only a claim) and images
 * over the pixel limit, as a 400 rather than a crash.
 */
export const assertUsableImage = async (buffer: Buffer): Promise<void> => {
  let width: number | undefined;
  let height: number | undefined;
  let format: string | undefined;
  try {
    ({ width, height, format } = await (await loadSharp())(buffer).metadata());
  } catch {
    throw new ValidationError(UNREADABLE);
  }
  if (!format || !['jpeg', 'png', 'webp'].includes(format) || !width || !height) {
    throw new ValidationError(UNREADABLE);
  }
  if (width * height > MAX_INPUT_PIXELS) throw new ValidationError(TOO_LARGE);
};
