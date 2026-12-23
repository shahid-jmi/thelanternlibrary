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
 * ornaments, then three columns (stacked on phones), each ending on its
 * policy link.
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
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <Reveal>
        {/* A size down: the practical page, a quiet beat after Chai Khana's big title. */}
        <h2 className="text-center text-2xl tracking-tight sm:text-3xl">{t('delivery.title')}</h2>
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

      {/* Delivery is the widest (its times as a compact 2×2); payment and
          returns beside it. No dividers: one-line columns would leave tall
          empty rules. Each column ends on its policy link, so they line up. */}
      <div className="mt-10 grid gap-12 text-center sm:mt-14 md:grid-cols-[2fr_1fr_1fr] md:gap-8">
        {delivery.length > 0 && (
          <Reveal className="h-full">
            <Column
              icon={<Truck className="h-6 w-6" strokeWidth={1.25} />}
              title={t('delivery.group.delivery')}
              link={{ to: '/shipping-policy', label: t('delivery.shippingPolicy') }}
            >
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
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
          <Reveal delay={80} className="h-full">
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
          <Reveal delay={160} className="h-full">
            <Column
              icon={<RotateCcw className="h-6 w-6" strokeWidth={1.25} />}
              title={returns.label}
              link={{ to: '/refund-policy', label: t('delivery.refundPolicy') }}
            >
              <p>{returns.values[0]}</p>
            </Column>
          </Reveal>
        )}
      </div>
    </section>
  );
}

/** One column: a gold line icon, the title, its facts, then its policy link. */
function Column({
  icon,
  title,
  link,
  children,
}: {
  icon: ReactNode;
  title: string;
  link?: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col px-2 lg:px-4">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-accent/40 text-accent">
        {icon}
      </span>
      <h3 className="mt-4 text-2xl">{title}</h3>
      <span aria-hidden="true" className="mx-auto mb-5 mt-3 block h-px w-10 bg-accent/50" />
      <div className="text-base leading-7">{children}</div>
      {link && (
        <Link
          to={link.to}
          className="mx-auto mt-auto pt-5 text-sm underline decoration-border underline-offset-[6px] opacity-75 transition hover:text-ember hover:decoration-ember hover:opacity-100"
        >
          {link.label}
        </Link>
      )}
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
