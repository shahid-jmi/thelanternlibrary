import { useTranslation } from 'react-i18next';
import { PackageCheck, Search, ShoppingBag, type LucideIcon } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import { Eyebrow } from '@/app/components/ui';

const STEPS: { numeral: string; icon: LucideIcon; key: 'browse' | 'cart' | 'receive' }[] = [
  { numeral: 'i', icon: Search, key: 'browse' },
  { numeral: 'ii', icon: ShoppingBag, key: 'cart' },
  { numeral: 'iii', icon: PackageCheck, key: 'receive' },
];

/**
 * The order journey as a route: three lake-teal stamps joined by a dashed path,
 * like a parcel's trail. Runs across on desktop and down the side on mobile.
 */
export default function HowToOrderSection() {
  const { t } = useTranslation();

  return (
    <div className="border-y border-border/60 bg-tint-lake">
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mb-14 text-center">
            <Eyebrow className="mb-3">vi.</Eyebrow>
            <h2 className="mb-4 text-3xl tracking-tight">{t('howToOrder.title')}</h2>
            <p className="mx-auto max-w-2xl leading-8 opacity-80">{t('howToOrder.subtitle')}</p>
          </div>
        </Reveal>

        <ol className="relative grid gap-10 md:grid-cols-3 md:gap-8">
          {/* The route: across the stamp centres on desktop, down their centres on mobile. */}
          <span
            aria-hidden="true"
            className="absolute inset-x-[16.66%] top-10 hidden border-t-2 border-dashed border-lake/35 md:block"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-10 start-10 top-10 border-s-2 border-dashed border-lake/35 md:hidden"
          />

          {STEPS.map(({ numeral, icon: Icon, key }, index) => (
            <li key={key} className="relative">
              <Reveal
                delay={index * 120}
                className="flex gap-6 md:flex-col md:items-center md:gap-0 md:text-center"
              >
                <span className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-lake/45 bg-background text-lake shadow-[0_6px_16px_rgba(46,26,8,0.08)]">
                  <span className="flex h-[3.75rem] w-[3.75rem] items-center justify-center rounded-full border border-dashed border-lake/35">
                    <Icon className="h-6 w-6" strokeWidth={1.5} />
                  </span>
                  <span className="absolute -end-1 -top-1 flex h-7 min-w-7 items-center justify-center rounded-full bg-lake px-1.5 text-xs italic text-lake-foreground">
                    {numeral}
                  </span>
                </span>
                <div className="pt-3 md:pt-6">
                  <h3 className="mb-2 text-xl">{t(`howToOrder.${key}.title`)}</h3>
                  <p className="max-w-xs leading-7 opacity-75">{t(`howToOrder.${key}.body`)}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
