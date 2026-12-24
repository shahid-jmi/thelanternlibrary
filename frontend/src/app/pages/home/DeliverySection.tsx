import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CreditCard, MapPin, Package, RotateCcw } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import { formatPrice } from '@/app/lib/format';
import { usePublicSettings } from '@/app/queries/orders';
import { buildRows, type FactRow } from '@/app/components/DeliveryFactsCard';
import { DAMAGE_REPORT_HOURS } from '@/app/pages/policies/policyContent';

/** Delivery estimates, nearest first: the first is the tile's headline. */
const DELIVERY_KEYS = ['local', 'domestic', 'abroad'];

type Tile = {
  key: string;
  icon: ReactNode;
  label: string;
  /** The one fact the tile leads with. */
  value: string;
  /** Smaller lines under it. */
  notes: ReactNode[];
};

/**
 * Delivery, payment and returns as four even tiles, one per question a buyer
 * asks before ordering: how soon it ships, how long it takes to arrive, how
 * to pay, and what happens if something goes wrong. Each leads with one fact,
 * so the tiles balance however much sits under it; both policies are linked
 * once, underneath.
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
  const find = (key: string) => rows.find((row) => row.key === key);
  const dispatch = find('dispatch');
  const payment = find('payment');
  const returns = find('returns');
  const [nearest, ...further] = rows.filter((row) => DELIVERY_KEYS.includes(row.key));

  const tiles: Tile[] = [];
  if (dispatch) {
    tiles.push({
      key: 'dispatch',
      icon: <Package />,
      label: dispatch.label,
      value: dispatch.values[0],
      notes:
        settings.freeDeliveryThreshold !== null
          ? [t('delivery.freeOver', { amount: formatPrice(settings.freeDeliveryThreshold) })]
          : [],
    });
  }
  if (nearest) {
    tiles.push({
      key: 'delivery',
      icon: <MapPin />,
      label: t('delivery.group.delivery'),
      value: nearest.values[0],
      // The nearest estimate's own label says where it applies; the rest follow.
      notes: [nearest.label, ...further.map((row) => <Estimate key={row.key} row={row} />)],
    });
  }
  if (payment) {
    tiles.push({
      key: 'payment',
      icon: <CreditCard />,
      label: payment.label,
      value: payment.values[0],
      notes: payment.values.slice(1),
    });
  }
  if (returns) {
    tiles.push({
      key: 'returns',
      icon: <RotateCcw />,
      label: returns.label,
      value: returns.values[0],
      notes: [t('refundCard.damageValue', { hours: DAMAGE_REPORT_HOURS })],
    });
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <Reveal>
        {/* A size down: the practical page, a quiet beat after Chai Khana's big title. */}
        <h2 className="text-center text-2xl tracking-tight sm:text-3xl">{t('delivery.title')}</h2>
        <div aria-hidden="true" className="mx-auto mt-4 flex max-w-[10rem] items-center gap-2">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70" />
          <span className="h-1.5 w-1.5 rotate-45 border border-gold/80" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/70" />
        </div>
      </Reveal>

      <ul className="mt-10 grid gap-4 sm:mt-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {tiles.map((tile, index) => (
          <li key={tile.key}>
            <Reveal delay={index * 80} className="h-full">
              <TileCard tile={tile} number={index + 1} />
            </Reveal>
          </li>
        ))}
      </ul>

      <nav
        aria-label={t('policies.navLabel')}
        className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm"
      >
        <PolicyLink to="/shipping-policy">{t('delivery.shippingPolicy')}</PolicyLink>
        <span aria-hidden="true" className="h-1 w-1 rotate-45 bg-gold/70" />
        <PolicyLink to="/refund-policy">{t('delivery.refundPolicy')}</PolicyLink>
      </nav>
    </section>
  );
}

/**
 * One tile, cut from the same stock as the parcel card and the contact
 * letter: cream paper with a dashed inner rule. A gold-ringed icon and the
 * tile's number head it; the label, the leading fact, then its notes under a
 * dotted rule. The icon is repeated large and faint in the corner, like a
 * watermark. Lifts a little on hover.
 */
function TileCard({ tile, number }: { tile: Tile; number: number }) {
  return (
    <div className="group h-full rounded-sm bg-card p-2 shadow-[0_1px_2px_rgba(46,26,8,0.06),0_10px_24px_-12px_rgba(46,26,8,0.16)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_2px_4px_rgba(46,26,8,0.08),0_20px_36px_-14px_rgba(46,26,8,0.24)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="relative flex h-full flex-col overflow-hidden rounded-[2px] border border-dashed border-lake/35 px-5 pb-6 pt-5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-6 -end-6 text-gold opacity-[0.08] transition duration-300 group-hover:opacity-[0.14] [&>svg]:h-28 [&>svg]:w-28 [&>svg]:stroke-1"
        >
          {tile.icon}
        </span>

        <div className="flex items-start justify-between">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-gold/50 bg-background text-accent transition group-hover:border-ember/50 group-hover:text-ember [&>svg]:h-5 [&>svg]:w-5 [&>svg]:stroke-[1.5]"
          >
            {tile.icon}
          </span>
          <span aria-hidden="true" className="text-sm italic tabular-nums text-accent/80">
            {String(number).padStart(2, '0')}
          </span>
        </div>

        <p className="mt-5 text-sm text-lake [font-variant-caps:all-small-caps] tracking-wider">
          {tile.label}
        </p>
        <p className="mt-1 text-balance text-xl leading-snug">{tile.value}</p>
        {tile.notes.length > 0 && (
          <ul className="relative mt-4 space-y-1 border-t border-dotted border-border pt-3 text-sm leading-6 opacity-75">
            {tile.notes.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** A further delivery estimate, as "Rest of India: 5–8 business days". */
function Estimate({ row }: { row: FactRow }) {
  return (
    <>
      <span className="italic">{row.label}</span>: {row.values.join(', ')}
    </>
  );
}

function PolicyLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="underline decoration-border underline-offset-[6px] opacity-75 transition hover:text-ember hover:decoration-ember hover:opacity-100"
    >
      {children}
    </Link>
  );
}
