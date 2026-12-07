import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import ImageTile from '@/app/components/ImageTile';
import { BotanicalCorner } from '@/app/components/Botanicals';
import Reveal from '@/app/components/Reveal';
import { Eyebrow } from '@/app/components/ui';
import { useGalleryPhotos } from '@/app/queries/gallery';
import { MOSAIC } from './data';

export default function FeelingSection() {
  const { t, i18n } = useTranslation();
  // The four newest gallery photos (the API returns newest first) fill the
  // mosaic; any slot without one keeps its stock photo, so the band never has
  // gaps while the gallery is small, loading or unavailable.
  const { data: gallery = [] } = useGalleryPhotos(i18n.language);
  const tiles = MOSAIC.map((tile, index) => {
    const photo = gallery[index];
    return photo
      ? { ...tile, key: photo._id, image: photo.image.url, alt: photo.caption || t(tile.labelKey) }
      : { ...tile, key: tile.labelKey, alt: t(tile.labelKey) };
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
          <Eyebrow className="mb-3">iii.</Eyebrow>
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
        {/* Phones: the four photos as a swipe row (the next one peeking in)
            instead of a tall 2×2 block. Larger screens: the mosaic. */}
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0">
          {tiles.map((tile, index) => (
            <Reveal
              key={tile.key}
              delay={index * 80}
              className="w-[62%] shrink-0 snap-start sm:w-auto"
            >
              <ImageTile
                className="aspect-square"
                src={tile.image}
                alt={tile.alt}
                placeholder={
                  <div className="flex flex-col items-center gap-3 text-tile-foreground">
                    <tile.icon className="h-8 w-8 text-tile-accent" strokeWidth={1.25} />
                    <span className="text-[9px] uppercase tracking-wide-lg opacity-70">
                      {t(tile.labelKey)}
                    </span>
                  </div>
                }
                overlay={
                  <span className="absolute left-3 top-2 text-sm italic text-tile-accent">
                    {tile.numeral}.
                  </span>
                }
              />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
