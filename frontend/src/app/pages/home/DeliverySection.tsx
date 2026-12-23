import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CreditCard, RotateCcw, Truck } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import { formatPrice } from '@/app/lib/format';
import { usePublicSettings } from '@/app/queries/orders';
import { buildRows } from '@/app/components/DeliveryFactsCard';

const DELIVERY_KEYS = ['dispatch', 'local', 'domestic', 'abroad'];

/**
 * Delivery, payment and returns, set straight on the paper like a page of a
 * printed catalogue: the heading, the free-delivery promise between two
 * ornaments, then three columns divided by hairlines (stacked on phones).
 * No boxes or tinted band, so it sits quietly between the warmer sections.
 *
 * Every answer comes from the admin Settings (see buildRows), so it always
 * matches checkout and the policy pages. Hidden until the settings load:
 * better no answers than wrong ones.
 */
export default function DeliverySection() {
  const { t } = useTranslation();
  const { data: settings } = usePublicSettings();
  if (!settings) return null;

  const rows = buildRows(settings, t);
  const delivery = rows.filter((row) => DELIVERY_KEYS.includes(row.key));
  const payment = rows.find((row) => row.key === 'payment');
  const returns = rows.find((row) => row.key === 'returns');

  return (
    <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <Reveal>
        <h2 className="text-center text-3xl tracking-tight sm:text-4xl">{t('delivery.title')}</h2>
        {settings.freeDeliveryThreshold !== null && (
          <div className="mx-auto mt-4 flex max-w-md items-center gap-4">
            <Ornament />
            <p className="shrink-0 text-lg italic text-ember">
              {t('delivery.freeOver', { amount: formatPrice(settings.freeDeliveryThreshold) })}
            </p>
            <Ornament flip />
          </div>
        )}
      </Reveal>

      <div className="mt-10 grid gap-10 text-center sm:mt-14 md:grid-cols-3 md:gap-0">
        {delivery.length > 0 && (
          <Reveal>
            <Column
              icon={<Truck className="h-6 w-6" strokeWidth={1.25} />}
              title={t('delivery.group.delivery')}
            >
              <dl className="space-y-3">
                {delivery.map((row) => (
                  <div key={row.key}>
                    <dt className="text-sm italic opacity-65">{row.label}</dt>
                    <dd>{row.values.join(', ')}</dd>
                  </div>
                ))}
              </dl>
            </Column>
          </Reveal>
        )}
        {payment && (
          <Reveal delay={80} className="md:border-s md:border-border">
            <Column
              icon={<CreditCard className="h-6 w-6" strokeWidth={1.25} />}
              title={payment.label}
            >
              <ul className="space-y-1.5">
                {payment.values.map((value) => (
                  <li key={value}>{value}</li>
                ))}
              </ul>
            </Column>
          </Reveal>
        )}
        {returns && (
          <Reveal delay={160} className="md:border-s md:border-border">
            <Column
              icon={<RotateCcw className="h-6 w-6" strokeWidth={1.25} />}
              title={returns.label}
            >
              <p>{returns.values[0]}</p>
            </Column>
          </Reveal>
        )}
      </div>

      <p className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[15px] sm:mt-14">
        <Link
          to="/shipping-policy"
          className="underline decoration-border underline-offset-[6px] opacity-80 transition hover:text-ember hover:decoration-ember hover:opacity-100"
        >
          {t('delivery.shippingPolicy')}
        </Link>
        <Link
          to="/refund-policy"
          className="underline decoration-border underline-offset-[6px] opacity-80 transition hover:text-ember hover:decoration-ember hover:opacity-100"
        >
          {t('delivery.refundPolicy')}
        </Link>
      </p>
    </section>
  );
}

/** One column: a gold line icon, the title, then its facts. */
function Column({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="px-4 lg:px-8">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-accent/40 text-accent">
        {icon}
      </span>
      <h3 className="mt-4 text-2xl">{title}</h3>
      <span aria-hidden="true" className="mx-auto mb-5 mt-3 block h-px w-10 bg-accent/50" />
      <div className="text-[16px] leading-7">{children}</div>
    </div>
  );
}

/** Hairline rule with a small diamond at its inner end, as in the hero. */
function Ornament({ flip = false }: { flip?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex flex-1 items-center gap-1.5 ${flip ? 'flex-row-reverse' : ''}`}
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70 rtl:bg-gradient-to-l" />
      <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
    </span>
  );
}
