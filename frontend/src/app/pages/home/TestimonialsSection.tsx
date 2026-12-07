import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Reveal from '@/app/components/Reveal';
import { Eyebrow } from '@/app/components/ui';
import { TESTIMONIALS_MIN_TO_SHOW } from '@/app/api/types';
import { useTestimonials } from '@/app/queries/testimonials';
import { POSTCARD_TILTS, ROMAN_NUMERALS } from './data';

/**
 * Reader notes as postcards — the shop sells letters, stamps and postcards,
 * so the reviews borrow that look: a dashed inner frame, a round postmark
 * with the reader's city, the quote, and a signature line. Cards rest at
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
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mb-12 text-center">
            <Eyebrow className="mb-3">iv.</Eyebrow>
            <h2 className="text-3xl tracking-tight">{t('testimonials.title')}</h2>
            <p className="mt-2 italic opacity-70">{t('testimonials.subtitle')}</p>
          </div>
        </Reveal>

        {/* Phones: a swipe row that bleeds to the screen edges (the padding
            keeps room for the tilted corners and shadows). md+: the grid. */}
        <div
          ref={rowRef}
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-[9%] py-5 sm:-mx-6 md:mx-0 md:grid md:snap-none md:grid-cols-3 md:gap-8 md:overflow-visible md:p-0"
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
                className="w-full shrink-0 snap-center md:w-auto"
                role="group"
                aria-roledescription={t('testimonials.slide')}
                aria-label={t('testimonials.slideOf', {
                  index: index + 1,
                  count: testimonials.length,
                })}
              >
                <Reveal delay={(index % 3) * 80} className="h-full">
                  <figure
                    className={`group relative h-full rounded-sm border border-border bg-card p-2.5 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_10px_24px_rgba(46,26,8,0.08)] transition duration-300 md:hover:rotate-0 md:hover:translate-y-0 hover:shadow-[0_2px_4px_rgba(46,26,8,0.08),0_16px_32px_rgba(46,26,8,0.12)] motion-reduce:transition-none ${tilt} ${mobilePose}`}
                  >
                    <div className="flex h-full flex-col rounded-[2px] border border-dashed border-gold/50 px-6 pb-6 pt-5">
                      <div className="flex items-start justify-between gap-4">
                        <span className="pt-1 text-xs uppercase tracking-[0.2em] text-accent">
                          {ROMAN_NUMERALS[index] ?? index + 1}.
                        </span>
                        {/* Postmark: city around a double ring, slightly askew like a real stamp. */}
                        <span
                          aria-hidden="true"
                          className="flex h-16 w-16 shrink-0 rotate-[-12deg] items-center justify-center rounded-full border-2 border-ember/35 p-1 text-ember/60"
                        >
                          <span className="flex h-full w-full flex-col items-center justify-center rounded-full border border-ember/30 text-center leading-none">
                            {city && (
                              <span className="mb-1 max-w-full truncate px-1 text-[8px] uppercase tracking-[0.12em]">
                                {city}
                              </span>
                            )}
                            <span className="text-[7px] uppercase tracking-[0.2em] opacity-80">
                              {t('testimonials.postmark')}
                            </span>
                          </span>
                        </span>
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
                        {city && <span className="block text-xs italic opacity-60">{city}</span>}
                      </figcaption>
                    </div>
                  </figure>
                </Reveal>
              </div>
            );
          })}
        </div>

        {/* Where you are in the row, and a way to jump (phones only). */}
        <div className="mt-2 flex justify-center gap-2 md:hidden">
          {testimonials.map((testimonial, index) => (
            <button
              key={testimonial._id}
              type="button"
              onClick={() => goTo(index)}
              aria-label={t('testimonials.goTo', { index: index + 1 })}
              aria-current={index === active ? 'true' : undefined}
              className="flex h-6 w-6 items-center justify-center"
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
