import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { PublicGalleryPhoto } from '@/app/api/types';

const SWIPE_THRESHOLD_PX = 50;

const NAV_BUTTON =
  'absolute top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#e8d5a8]/30 text-[#e8d5a8] transition hover:border-[#e8d5a8]/70 hover:bg-[#e8d5a8]/10';

/**
 * Full-screen viewer for the About page gallery. Portalled to <body> so it
 * sits above the site's vignette and grain layers. Escape closes; arrow keys
 * and swipes step through photos (direction follows the page's reading order).
 */
export default function GalleryLightbox({
  photos,
  index,
  onNavigate,
  onClose,
}: {
  photos: PublicGalleryPhoto[];
  index: number;
  onNavigate: (index: number) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchStartX = useRef<number | null>(null);
  const isRtl = i18n.language === 'ur';
  const photo = photos[index];
  const hasMany = photos.length > 1;

  const step = (delta: number) => onNavigate((index + delta + photos.length) % photos.length);

  // Latest handlers for the one-time key listener below.
  const handlers = useRef({ step, onClose, isRtl });
  handlers.current = { step, onClose, isRtl };

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      const { step: go, onClose: close, isRtl: rtl } = handlers.current;
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') go(rtl ? -1 : 1);
      if (event.key === 'ArrowLeft') go(rtl ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, []);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={photo.caption}
      className="lightbox-backdrop fixed inset-0 z-[70] flex flex-col bg-[#1a120a]/95 text-[#e8d5a8]"
      onClick={onClose}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0].clientX;
      }}
      onTouchEnd={(event) => {
        if (touchStartX.current === null || !hasMany) return;
        const dx = event.changedTouches[0].clientX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return;
        // Swiping left reveals the next photo in LTR, the previous one in RTL.
        step(dx < 0 !== isRtl ? 1 : -1);
      }}
    >
      <div className="flex items-center justify-between px-5 py-4 sm:px-8">
        <span className="text-sm italic opacity-70">
          {hasMany && t('aboutPage.gallery.counter', { current: index + 1, total: photos.length })}
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t('aboutPage.gallery.close')}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#e8d5a8]/30 transition hover:border-[#e8d5a8]/70 hover:bg-[#e8d5a8]/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20">
        {hasMany && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              step(-1);
            }}
            aria-label={t('aboutPage.gallery.previous')}
            className={`${NAV_BUTTON} start-3 hidden sm:flex sm:start-6`}
          >
            <ChevronLeft className="h-6 w-6 rtl:rotate-180" />
          </button>
        )}

        <figure
          key={photo._id}
          className="lightbox-photo flex max-h-full flex-col items-center"
          onClick={(event) => event.stopPropagation()}
        >
          <img
            src={photo.image.url}
            alt={photo.caption}
            className="max-h-[calc(100vh-11rem)] w-auto max-w-full rounded-sm object-contain shadow-[0_30px_80px_rgba(0,0,0,0.55)]"
          />
          <figcaption className="mt-5 text-center">
            <span className="text-lg italic sm:text-xl">{photo.caption}</span>
            {photo.eventYear && (
              <span className="ms-3 text-sm text-[#c9913a] [font-variant-caps:all-small-caps] tracking-wider">
                {photo.eventYear}
              </span>
            )}
          </figcaption>
        </figure>

        {hasMany && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              step(1);
            }}
            aria-label={t('aboutPage.gallery.next')}
            className={`${NAV_BUTTON} end-3 hidden sm:flex sm:end-6`}
          >
            <ChevronRight className="h-6 w-6 rtl:rotate-180" />
          </button>
        )}
      </div>
      <div className="h-6 shrink-0" />
    </div>,
    document.body
  );
}
