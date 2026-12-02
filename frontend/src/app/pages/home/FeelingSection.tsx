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
    <section className="dark relative mt-12 w-full overflow-hidden border-y border-border bg-background py-20 text-foreground">
      {/* Same sprigs as the About page quote band, tucked into opposite corners. */}
      <BotanicalCorner className="pointer-events-none absolute -bottom-6 -left-4 h-44 w-44 text-accent opacity-30" />
      <BotanicalCorner
        flip
        className="pointer-events-none absolute -right-4 -top-6 h-44 w-44 rotate-180 text-accent opacity-30"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <Reveal>
          <Eyebrow className="mb-3">iv.</Eyebrow>
          <h2 className="mb-6 text-4xl leading-tight tracking-tight">{t('feeling.title')}</h2>
          <p className="mb-5 text-xl italic leading-9 opacity-90">{t('feeling.lead')}</p>
          <p className="max-w-md leading-8 opacity-75">{t('feeling.body')}</p>
          <Link
            to="/about"
            className="mt-8 inline-block text-xs uppercase tracking-label text-accent transition hover:opacity-75"
          >
            {t('feeling.readMore')}
          </Link>
        </Reveal>
        <div className="grid grid-cols-2 gap-4">
          {tiles.map((tile, index) => (
            <Reveal key={tile.key} delay={index * 80}>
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
