import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ItemImage } from '@/app/api/types';
import { GALLERY_SIZES, itemSrcSet } from '@/app/lib/imageSizes';

/**
 * Detail-page photo gallery: one large photo plus a strip of small
 * thumbnails. Only the photo on screen is downloaded at full size — the
 * thumbnails use the 480px copies — so five photos cost little more than one
 * until someone actually looks through them.
 */
export default function ImageGallery({
  images,
  alt,
  aspect,
  fallback,
  overlay,
  mat = false,
}: {
  images: ItemImage[];
  alt: string;
  /** Tailwind aspect class for the main photo, e.g. "aspect-[2/3]". */
  aspect: string;
  /** Shown when there are no photos at all. */
  fallback: ReactNode;
  /** Extra layer over the main photo (e.g. a badge). */
  overlay?: ReactNode;
  /**
   * Frame the photo as a mounted print, like the keepsake cards: a wider cream
   * mat, a gold hairline round the photo like a mount's bevel, and (light
   * mode) a photo shot on white taking the mat's cream instead of showing as
   * a white block.
   */
  mat?: boolean;
}) {
  const { t } = useTranslation();
  const [active, setActive] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const count = images.length;
  const current = images[Math.min(active, count - 1)];
  const go = (step: number) => setActive((index) => (index + step + count) % count);

  return (
    <div>
      <div
        className={`relative ${aspect} w-full overflow-hidden rounded-sm border border-border/70 bg-card shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_14px_30px_rgb(var(--shadow-ink)/calc(0.12*var(--shadow-k)))] ${
          mat ? 'p-4 sm:p-6' : 'p-2 backdrop-blur-md sm:p-3'
        }`}
        onKeyDown={(event) => {
          if (count < 2) return;
          if (event.key === 'ArrowRight') go(document.dir === 'rtl' ? -1 : 1);
          if (event.key === 'ArrowLeft') go(document.dir === 'rtl' ? 1 : -1);
        }}
        onTouchStart={(event) => {
          touchStartX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = touchStartX.current;
          const end = event.changedTouches[0]?.clientX;
          touchStartX.current = null;
          if (start === null || end === undefined || count < 2) return;
          const delta = end - start;
          if (Math.abs(delta) > 40) go(delta < 0 ? 1 : -1);
        }}
      >
        <div
          className={`h-full w-full overflow-hidden ${
            mat
              ? 'isolate rounded-[2px] bg-card outline outline-1 outline-offset-[5px] outline-gold/45'
              : 'rounded-sm bg-background'
          }`}
        >
          {current ? (
            <img
              key={current._id}
              src={current.url}
              // A phone screen is well served by the small copy; larger
              // screens get the 1200px one.
              // The same as the middleware's preload (lib/imageSizes).
              srcSet={itemSrcSet(current)}
              sizes={GALLERY_SIZES}
              alt={count > 1 ? t('gallery.photoOf', { alt, number: active + 1, count }) : alt}
              // The page's main photo: fetched ahead of everything else.
              // Lowercase: this React version passes it to the DOM as written.
              {...(active === 0 ? { fetchpriority: 'high' } : {})}
              decoding="async"
              className={`h-full w-full object-cover ${mat ? 'mix-blend-multiply dark:mix-blend-normal' : ''}`}
            />
          ) : (
            fallback
          )}
        </div>
        {overlay}

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={t('gallery.previous')}
              className="absolute start-3 top-1/2 flex size-[44px] -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/90 shadow-sm transition hover:border-ember hover:text-ember"
            >
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={t('gallery.next')}
              className="absolute end-3 top-1/2 flex size-[44px] -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/90 shadow-sm transition hover:border-ember hover:text-ember"
            >
              <ChevronRight className="h-5 w-5 rtl:rotate-180" />
            </button>
            <span className="absolute bottom-3 end-3 rounded-full bg-card/90 px-2.5 py-0.5 text-xs shadow-sm">
              {active + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <ul className="mt-3 flex justify-center gap-2 lg:justify-start">
          {images.map((image, index) => (
            <li key={image._id} className="w-1/5 max-w-20">
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-label={t('gallery.show', { number: index + 1 })}
                aria-current={index === active ? 'true' : undefined}
                className={`block w-full overflow-hidden rounded-sm border transition ${
                  index === active
                    ? 'border-ember ring-1 ring-ember'
                    : 'border-border opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={image.thumbUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="aspect-square w-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
