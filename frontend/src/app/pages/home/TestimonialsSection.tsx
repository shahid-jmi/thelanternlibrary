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
 * slight angles and straighten on hover (desktop only; stacked on mobile).
 *
 * Notes come from the admin Testimonials tab. The section stays hidden until
 * at least TESTIMONIALS_MIN_TO_SHOW are published (and while loading or on
 * error) — no placeholder reviews are ever shown.
 */
export default function TestimonialsSection() {
  const { t, i18n } = useTranslation();
  const { data: testimonials = [] } = useTestimonials(i18n.language);

  if (testimonials.length < TESTIMONIALS_MIN_TO_SHOW) {
    return null;
  }

  return (
    <div className="border-b border-border/60 bg-tint-rose">
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mb-12 text-center">
            <Eyebrow className="mb-3">v.</Eyebrow>
            <h2 className="text-3xl tracking-tight">{t('testimonials.title')}</h2>
            <p className="mt-2 italic opacity-70">{t('testimonials.subtitle')}</p>
          </div>
        </Reveal>

        <div className="grid gap-6 md:grid-cols-3 md:gap-8">
          {testimonials.map((testimonial, index) => {
            const { name, city, quote } = testimonial;
            const tilt = POSTCARD_TILTS[index % POSTCARD_TILTS.length];
            return (
              <Reveal key={testimonial._id} delay={(index % 3) * 80} className="h-full">
                <figure
                  className={`group relative h-full rounded-sm border border-border bg-card p-2.5 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_10px_24px_rgba(46,26,8,0.08)] transition duration-300 md:hover:rotate-0 md:hover:translate-y-0 hover:shadow-[0_2px_4px_rgba(46,26,8,0.08),0_16px_32px_rgba(46,26,8,0.12)] motion-reduce:transition-none ${tilt}`}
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
            );
          })}
        </div>
      </section>
    </div>
  );
}
