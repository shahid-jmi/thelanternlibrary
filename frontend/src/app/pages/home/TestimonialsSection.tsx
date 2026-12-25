import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Reveal from '@/app/components/Reveal';
import Postmark from '@/app/components/Postmark';
import { TESTIMONIALS_MIN_TO_SHOW } from '@/app/api/types';
import { useTestimonials } from '@/app/queries/testimonials';

/** Resting angles for the cards on wider screens; they straighten on hover. */
const POSTCARD_TILTS = [
  'md:-rotate-[1.25deg]',
  'md:rotate-[0.75deg] md:translate-y-3',
  'md:-rotate-[0.5deg]',
];
const ROMAN_NUMERALS = ['i', 'ii', 'iii', 'iv', 'v', 'vi'];

/**
 * Reader notes as postcards — the shop sells letters, stamps and postcards,
 * so the reviews borrow that look: a dashed inner frame, a round postmark
 * with the reader's city (or Kashmir when none is given), the quote, and a
 * signature line. Cards rest at
 * slight angles and straighten on hover. On phones they become a swipeable
 * row: one card centred at a time with the next peeking in, the centred card
 * straight and its neighbours askew, and dots to show (and jump to) a card.
 *
 * Notes come from the admin Testimonials tab. The section stays hidden until
 * at least TESTIMONIALS_MIN_TO_SHOW are published (and while loading or on
 * error) — no placeholder reviews are ever shown.
 */
export default function TestimonialsSection() {
  const { t, i18n } = useTranslation();
  const { data: testimonials = [] } = useTestimonials(i18n.language);
  const { rowRef, active, goTo } = useSnapRow(testimonials.length);

  if (testimonials.length < TESTIMONIALS_MIN_TO_SHOW) {
    return null;
  }

  return (
    <div className="border-b border-border/60 bg-tint-rose">
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
        <Reveal>
          <div className="mb-8 text-center sm:mb-12">
            {/* A size up, like Offer: the rose band is one of the page's big beats. */}
            <h2 className="text-4xl tracking-tight sm:text-5xl">{t('testimonials.title')}</h2>
            <p className="mt-2 text-lg italic opacity-70">{t('testimonials.subtitle')}</p>
          </div>
        </Reveal>

        {/* Phones: a swipe row that bleeds to the screen edges (the padding
            keeps room for the tilted corners and shadows). md+: centred rows
            that wrap, two to a row on tablets and three (four when the count
            divides by four) on desktops, so a last card never sits alone at
            the left. */}
        <div
          ref={rowRef}
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-[9%] py-5 sm:-mx-6 md:mx-0 md:snap-none md:flex-wrap md:justify-center md:gap-8 md:overflow-visible md:p-0"
        >
          {testimonials.map((testimonial, index) => {
            const { name, city, quote } = testimonial;
            const tilt = POSTCARD_TILTS[index % POSTCARD_TILTS.length];
            const isActive = index === active;
            // Phones: the centred card lies straight, the others askew and a
            // touch smaller, alternating direction like the desktop tilt.
            const mobilePose = isActive
              ? 'max-md:rotate-0 max-md:scale-100'
              : `${index % 2 ? 'max-md:rotate-[1.5deg]' : 'max-md:-rotate-[1.5deg]'} max-md:scale-[0.95]`;
            return (
              <div
                key={testimonial._id}
                className={`w-full shrink-0 snap-center md:w-[calc((100%-2rem)/2)] ${
                  testimonials.length % 4 === 0
                    ? 'lg:w-[calc((100%-6rem)/4)]'
                    : 'lg:w-[calc((100%-4rem)/3)]'
                }`}
                role="group"
                aria-roledescription={t('testimonials.slide')}
                aria-label={t('testimonials.slideOf', {
                  index: index + 1,
                  count: testimonials.length,
                })}
              >
                <Reveal delay={(index % 3) * 80} className="h-full">
                  <figure
                    className={`group relative h-full rounded-sm border border-border bg-card p-2.5 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_10px_24px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k)))] transition duration-300 md:hover:rotate-0 md:hover:translate-y-0 hover:shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k))),0_16px_32px_rgb(var(--shadow-ink)/calc(0.12*var(--shadow-k)))] motion-reduce:transition-none ${tilt} ${mobilePose}`}
                  >
                    <div className="flex h-full flex-col rounded-[2px] border border-dashed border-gold/50 px-6 pb-6 pt-5">
                      <div className="flex items-start justify-between gap-4">
                        <span className="pt-1 text-xs uppercase tracking-[0.2em] text-accent">
                          {ROMAN_NUMERALS[index] ?? index + 1}.
                        </span>
                        <Postmark place={city || t('testimonials.postmark')} />
                      </div>

                      <blockquote className="mt-4 flex-1 text-lg italic leading-relaxed sm:text-xl">
                        <span aria-hidden="true" className="me-1 text-gold">
                          “
                        </span>
                        {quote}
                        <span aria-hidden="true" className="ms-0.5 text-gold">
                          ”
                        </span>
                      </blockquote>

                      <figcaption className="mt-6 border-t border-border/70 pt-4">
                        <span className="block text-base">— {name}</span>
                        {city && <span className="block text-xs italic opacity-70">{city}</span>}
                      </figcaption>
                    </div>
                  </figure>
                </Reveal>
              </div>
            );
          })}
        </div>

        {/* Where you are in the row, and a way to jump (phones only). */}
        {/* 44px tap areas around the small dots, touching rather than gapped. */}
        <div className="mt-2 flex justify-center md:hidden">
          {testimonials.map((testimonial, index) => (
            <button
              key={testimonial._id}
              type="button"
              onClick={() => goTo(index)}
              aria-label={t('testimonials.goTo', { index: index + 1 })}
              aria-current={index === active ? 'true' : undefined}
              className="flex size-[44px] items-center justify-center"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 ${
                  index === active ? 'w-5 bg-ember' : 'w-1.5 bg-foreground/25'
                }`}
              />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

/**
 * Tracks which card of a horizontal snap row is centred, and scrolls to a
 * card on request. Works in RTL (where scrollLeft runs negative) because it
 * compares card centres with the row's centre on screen.
 */
function useSnapRow(count: number) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = row.getBoundingClientRect();
        const centre = box.left + box.width / 2;
        let best = 0;
        let bestDistance = Infinity;
        Array.from(row.children).forEach((child, index) => {
          const rect = child.getBoundingClientRect();
          const distance = Math.abs(rect.left + rect.width / 2 - centre);
          if (distance < bestDistance) {
            bestDistance = distance;
            best = index;
          }
        });
        setActive(best);
      });
    };
    update();
    row.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      row.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [count]);

  const goTo = useCallback((index: number) => {
    const row = rowRef.current;
    const card = row?.children[index] as HTMLElement | undefined;
    if (!row || !card) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rowBox = row.getBoundingClientRect();
    const cardBox = card.getBoundingClientRect();
    // Scroll the row only (scrollIntoView could also move the page).
    row.scrollBy({
      left: cardBox.left + cardBox.width / 2 - (rowBox.left + rowBox.width / 2),
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, []);

  return { rowRef, active, goTo };
}
