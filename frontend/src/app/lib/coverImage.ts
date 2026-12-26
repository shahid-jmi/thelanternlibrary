import type { CoverImage } from '@/app/api/types';

// Category and gallery photos come in two sizes (1200px and 480px). Photos
// saved before the small copy existed have only the large one until the
// backend's backfill script has run; then both of these fall back to it.

/** The small copy, for tiles that never show more than ~240px wide. */
export const thumbOf = (image: CoverImage): string => image.thumbUrl || image.url;

/** Both copies for a browser to choose between, or nothing if there's only one. */
export const coverSrcSet = (image: CoverImage): string | undefined =>
  image.thumbUrl && image.thumbUrl !== image.url
    ? `${image.thumbUrl} 480w, ${image.url} 1200w`
    : undefined;
