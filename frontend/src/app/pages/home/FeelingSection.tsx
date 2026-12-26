import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import ImageTile from '@/app/components/ImageTile';
import { BotanicalCorner } from '@/app/components/Botanicals';
import LanternMark from '@/app/components/LanternMark';
import Reveal from '@/app/components/Reveal';
import { useGalleryPhotos } from '@/app/queries/gallery';
import { coverSrcSet, thumbOf } from '@/app/lib/coverImage';

/**
 * Each print's resting angle and nudge on wider screens, so the four sit like
 * photos laid on a desk rather than a grid; hover straightens one.
 */
const PRINT_POSES = [
  'sm:-rotate-[2deg]',
  'sm:rotate-[1.5deg] sm:translate-y-4',
  'sm:rotate-[1deg] sm:-translate-y-2',
  'sm:-rotate-[1.5deg] sm:translate-y-2',
];

// TODO(client photos): these are stock photos from Pexels standing in for the
// shop. This band shows the four newest photos from admin → Gallery, and only
// falls back to these for slots the Gallery can't fill. Once the client has
// uploaded four or more real photos there (with captions, which show under
// each print), these never appear. Keep the list anyway as the fallback in
// case the Gallery is emptied or fails to load.
// Note: the Gallery also feeds "From the road" on the About page, so the same
// photos show in both places.
const STOCK_PHOTOS = [
  {
    labelKey: 'feeling.mosaic.lamplight',
    image:
      'https://images.pexels.com/photos/32824756/pexels-photo-32824756/free-photo-of-elegant-ornate-lantern-with-warm-glow-indoors.jpeg?auto=compress&cs=tinysrgb&fm=webp&w=800',
  },
  {
    labelKey: 'feeling.mosaic.readingCorners',
    image:
      'https://images.pexels.com/photos/30710413/pexels-photo-30710413/free-photo-of-cozy-reading-nook-with-armchair-and-bookshelf.jpeg?auto=compress&cs=tinysrgb&fm=webp&w=800',
  },
  {
    labelKey: 'feeling.mosaic.shelves',
    image:
      'https://images.pexels.com/photos/35615925/pexels-photo-35615925/free-photo-of-quiet-library-aisle-with-bookshelves.jpeg?auto=compress&cs=tinysrgb&fm=webp&w=800',
  },
  {
    labelKey: 'feeling.mosaic.kahwa',
    image:
      'https://images.pexels.com/photos/34012546/pexels-photo-34012546/free-photo-of-cozy-still-life-with-tea-and-books.jpeg?auto=compress&cs=tinysrgb&fm=webp&w=800',
  },
];

export default function FeelingSection() {
  const { t, i18n } = useTranslation();
  // The four newest admin Gallery photos (the API returns newest first); any
  // slot without one keeps its stock photo for now (see the TODO above), so
  // the band always shows four.
  const { data: gallery = [] } = useGalleryPhotos(i18n.language);
  const photos = STOCK_PHOTOS.map((stock, index) => {
    const photo = gallery[index];
    return photo
      ? {
          key: photo._id,
          src: thumbOf(photo.image),
          srcSet: coverSrcSet(photo.image),
          alt: photo.caption || t('feeling.photoAlt'),
          caption: photo.caption || '',
        }
      : {
          key: stock.labelKey,
          src: stock.image,
          alt: t(stock.labelKey),
          caption: t(stock.labelKey),
        };
  });

  return (
    <section className="dark relative mt-8 w-full overflow-hidden border-y border-border bg-background py-12 text-foreground sm:mt-12 sm:py-20">
      {/* Same sprigs as the About page quote band, tucked into opposite corners. */}
      <BotanicalCorner className="pointer-events-none absolute -bottom-6 -left-4 h-28 w-28 text-accent opacity-30 sm:h-44 sm:w-44" />
      <BotanicalCorner
        flip
        className="pointer-events-none absolute -right-4 -top-6 h-28 w-28 rotate-180 text-accent opacity-30 sm:h-44 sm:w-44"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 sm:gap-12 sm:px-6 lg:grid-cols-2 lg:px-8">
        <Reveal>
          <LanternMark className="mb-5 h-14 w-auto text-accent opacity-80 sm:h-16" />
          <h2 className="mb-4 text-3xl leading-tight tracking-tight sm:mb-6 sm:text-4xl">
            {t('feeling.title')}
          </h2>
          <p className="mb-4 text-lg italic leading-8 opacity-90 sm:mb-5 sm:text-xl sm:leading-9">
            {t('feeling.lead')}
          </p>
          <p className="max-w-md leading-8 opacity-75">{t('feeling.body')}</p>
          <Link
            to="/about"
            className="mt-6 inline-block text-xs uppercase tracking-label text-accent transition hover:opacity-75 sm:mt-8"
          >
            {t('feeling.readMore')}
          </Link>
        </Reveal>
        {/* The photos as prints on a cream mat, each with a small caption,
            resting at slight angles like photos laid on a desk (straight on
            hover). Phones: a swipe row with the next print peeking in. */}
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 py-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-8 sm:overflow-visible sm:px-2 sm:py-2">
          {photos.map((photo, index) => (
            <Reveal
              key={photo.key}
              delay={index * 80}
              className="w-[62%] shrink-0 snap-start sm:w-auto"
            >
              <figure
                className={`rounded-[2px] bg-[#f4ead6] p-2 pb-1 shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.1*var(--shadow-k))),0_14px_30px_rgb(var(--shadow-ink)/calc(0.14*var(--shadow-k)))] transition duration-300 hover:rotate-0 hover:translate-y-0 motion-reduce:transition-none sm:p-2.5 sm:pb-1.5 ${PRINT_POSES[index % PRINT_POSES.length]}`}
              >
                <ImageTile
                  className="aspect-square"
                  src={photo.src}
                  srcSet={'srcSet' in photo ? photo.srcSet : undefined}
                  sizes="(min-width: 1024px) 18vw, (min-width: 640px) 40vw, 62vw"
                  alt={photo.alt}
                />
                <figcaption className="truncate px-1 py-1.5 text-center text-sm italic text-[#5a4630]">
                  {photo.caption || '\u00a0'}
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
