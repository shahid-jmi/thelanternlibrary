// Image sizes shared by the app and the Cloudflare middleware (which preloads
// a page's main photo before the app runs). They must match exactly, or the
// browser downloads the photo twice. Nothing here may use import.meta.env.

/**
 * The homepage photo (also on About). In public/images with a version in the
 * name, so the middleware can name it before the app's own files are known:
 * bump the -v1 when a file changes, so caches holding the old one aren't
 * served it.
 */
export const HERO_PHOTO = {
  src: '/images/hero-lantern-v1.webp',
  srcSet: '/images/hero-lantern-600-v1.webp 600w, /images/hero-lantern-v1.webp 941w',
  // The arch's width at each breakpoint (HeroSection).
  sizes: '(min-width: 1280px) 32rem, (min-width: 1024px) 30rem, (min-width: 640px) 26rem, 16rem',
} as const;

/** A book or product photo in the sizes the backend stores. */
export interface SizedImage {
  url: string;
  /** 800px; missing (or the large copy again) for photos saved before it existed. */
  mediumUrl?: string;
  thumbUrl: string;
}

/** The main photo on a book or product page (ImageGallery). */
export const GALLERY_SIZES = '(min-width: 1024px) 420px, 90vw';

export const itemSrcSet = (image: SizedImage): string =>
  [
    `${image.thumbUrl} 480w`,
    ...(image.mediumUrl && image.mediumUrl !== image.url ? [`${image.mediumUrl} 800w`] : []),
    `${image.url} 1200w`,
  ].join(', ');
