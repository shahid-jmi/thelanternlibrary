import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicGalleryPhoto } from '@/app/api/types';
import { useGalleryPhotos } from '@/app/queries/gallery';
import Reveal from '@/app/components/Reveal';
import { Eyebrow } from '@/app/components/ui';
import GalleryLightbox from './GalleryLightbox';
import { coverSrcSet, thumbOf } from '@/app/lib/coverImage';

// Cycled per photo so the wall reads as a hand-laid collage rather than a grid.
const ASPECTS = ['aspect-[4/5]', 'aspect-[4/3]', 'aspect-square', 'aspect-[3/4]', 'aspect-[5/4]'];
const TILTS = [-2.2, 1.6, -0.8, 2.4, -1.6, 0.9];
const TAPE_TILTS = [-4, 3, -2, 5, -3, 2];

const SMALL_CAPS = '[font-variant-caps:all-small-caps] tracking-caps';

/**
 * "From the road" — event photos the admin uploads from the dashboard. Laid
 * out as prints dropped onto a table: each one settles into a slight tilt and
 * "develops" (blur and sepia clear) as it scrolls in, straightens on hover,
 * and opens full-screen on click. Renders nothing until there is a photo.
 */
export default function GallerySection() {
  const { t, i18n } = useTranslation();
  const { data: photos } = useGalleryPhotos(i18n.language);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (!photos?.length) return null;

  // Masonry columns, narrowed for very small sets so one or two prints
  // don't sit stranded in a three-column layout.
  const layout =
    photos.length === 1
      ? 'mx-auto max-w-md columns-1'
      : photos.length === 2
        ? 'mx-auto max-w-3xl columns-2'
        : 'columns-2 md:columns-3';

  return (
    <section className="relative py-12 sm:py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mb-10 grid gap-4 sm:mb-16 sm:gap-6 lg:mb-20 lg:grid-cols-[3fr_2fr] lg:items-end lg:gap-16">
            <div>
              <Eyebrow className="mb-4">{t('aboutPage.gallery.eyebrow')}</Eyebrow>
              <h2 className="text-3xl leading-tight tracking-snug sm:text-5xl">
                {t('aboutPage.gallery.title')}
              </h2>
            </div>
            <p className="text-base italic leading-7 opacity-75 sm:leading-8">
              {t('aboutPage.gallery.intro')}
            </p>
          </div>
        </Reveal>

        <ul className={`gap-4 sm:gap-8 ${layout}`}>
          {photos.map((photo, index) => (
            <li key={photo._id} className="mb-6 break-inside-avoid sm:mb-12">
              <Reveal delay={(index % 6) * 90}>
                <GalleryPrint photo={photo} index={index} onOpen={() => setOpenIndex(index)} />
              </Reveal>
            </li>
          ))}
        </ul>
      </div>

      {openIndex !== null && (
        <GalleryLightbox
          photos={photos}
          index={openIndex}
          onNavigate={setOpenIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </section>
  );
}

function GalleryPrint({
  photo,
  index,
  onOpen,
}: {
  photo: PublicGalleryPhoto;
  index: number;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const style = {
    '--tilt': `${TILTS[index % TILTS.length]}deg`,
    '--develop-delay': `${(index % 6) * 90 + 150}ms`,
  } as CSSProperties;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t('aboutPage.gallery.open', { caption: photo.caption })}
      className="gallery-print group relative block w-full cursor-zoom-in rounded-sm p-2 text-start outline-none focus-visible:ring-2 focus-visible:ring-ember/60 sm:p-2.5"
      style={style}
    >
      <span
        aria-hidden="true"
        className="absolute -top-3 left-1/2 z-10 h-6 w-16 -translate-x-1/2 bg-accent/30 sm:w-20"
        style={{ rotate: `${TAPE_TILTS[index % TAPE_TILTS.length]}deg` }}
      />
      <span className={`block overflow-hidden rounded-[1px] ${ASPECTS[index % ASPECTS.length]}`}>
        <img
          src={thumbOf(photo.image)}
          srcSet={coverSrcSet(photo.image)}
          sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
          alt=""
          loading="lazy"
          className="gallery-print-photo h-full w-full object-cover"
        />
      </span>
      <span className="flex items-baseline justify-between gap-3 px-1 pb-1 pt-3 sm:pt-3.5">
        <span className="text-sm italic leading-snug sm:text-base">{photo.caption}</span>
        {photo.eventYear && (
          <span className={`shrink-0 text-sm text-accent ${SMALL_CAPS}`}>{photo.eventYear}</span>
        )}
      </span>
    </button>
  );
}
