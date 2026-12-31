import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Tag } from 'lucide-react';
import { useCategories } from '@/app/queries/categories';
import ImageTile from '@/app/components/ImageTile';
import StatusMessage from '@/app/components/StatusMessage';
import RetryMessage from '@/app/components/RetryMessage';
import Reveal from '@/app/components/Reveal';
import { coverSrcSet, thumbOf } from '@/app/lib/coverImage';

// Widths account for the gaps below: 1 gap at 2 columns (1rem), 2 at 3
// columns (2 × 2rem), 4 at 5 columns (4 × 2.5rem).
const TILE_WIDTH = 'w-[calc((100%-1rem)/2)] sm:w-[calc((100%-4rem)/3)] lg:w-[calc((100%-10rem)/5)]';

export default function OfferSection() {
  const { t, i18n } = useTranslation();
  const categoriesQuery = useCategories(i18n.language);

  const categories = categoriesQuery.data ?? [];
  const loading = categoriesQuery.isPending;
  const error = categoriesQuery.isError;

  return (
    <section
      id="offer"
      className="mx-auto max-w-7xl scroll-mt-32 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
    >
      {/* One size up from the plainer shelves: the first heading after the
          hero, so it opens the page's second beat. */}
      <Reveal>
        <h2 className="mb-8 text-center text-4xl tracking-tight sm:mb-12 sm:text-5xl">
          {t('offer.title')}
        </h2>
      </Reveal>
      {error && (
        <RetryMessage
          message={t('home.shelvesError')}
          retrying={categoriesQuery.isFetching}
          onRetry={() => void categoriesQuery.refetch()}
        />
      )}
      {!loading && !error && categories.length === 0 && (
        <StatusMessage>{t('offer.empty')}</StatusMessage>
      )}
      {/* Flex-wrap (not grid) so a part-filled last row sits centred under
          the heading. Each photo sits on a cream mat like a framed print: the
          photos are dark and detailed, and the mat plus wide gutters keep
          neighbouring tiles from blurring into one block. */}
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-6 sm:gap-x-8 sm:gap-y-14 lg:gap-x-10">
        {loading
          ? Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className={TILE_WIDTH}>
                <div className="shimmer aspect-[4/5] rounded-sm" />
              </div>
            ))
          : categories.map((category, index) => (
              <Reveal key={category._id} delay={(index % 5) * 70} className={TILE_WIDTH}>
                <Link to={`/category/${category.slug}`} className="group block text-center">
                  <div className="rounded-sm border border-border/70 bg-card p-1.5 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_6px_18px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k)))] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k))),0_12px_28px_rgb(var(--shadow-ink)/calc(0.14*var(--shadow-k)))] sm:p-2">
                    <ImageTile
                      className="aspect-[4/5]"
                      src={thumbOf(category.coverImage)}
                      srcSet={coverSrcSet(category.coverImage)}
                      sizes="(min-width: 1024px) 18vw, (min-width: 640px) 30vw, 48vw"
                      alt={category.name}
                      placeholder={
                        <Tag className="h-10 w-10 text-tile-accent" strokeWidth={1.25} />
                      }
                    />
                  </div>
                  <h3 className="mt-3 text-base leading-snug transition group-hover:text-ember sm:mt-4 sm:text-lg">
                    {category.name}
                  </h3>
                  {/* The tagline says what the category actually holds ("Tote
                      bags"), so it shows at every width, not just desktop. */}
                  {category.tagline && (
                    <p className="mt-0.5 text-sm italic leading-5 opacity-70 sm:mt-1 sm:leading-6 sm:opacity-65">
                      {category.tagline}
                    </p>
                  )}
                </Link>
              </Reveal>
            ))}
      </div>
    </section>
  );
}
