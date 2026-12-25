import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CreditCard, MapPin, MessageCircle, Package, RotateCcw } from 'lucide-react';
import Reveal from '@/app/components/Reveal';
import { formatPrice } from '@/app/lib/format';
import { usePublicSettings } from '@/app/queries/orders';
import { buildRows, type FactRow } from '@/app/components/DeliveryFactsCard';
import { DAMAGE_REPORT_HOURS } from '@/app/pages/policies/policyContent';
import GoldRule from '@/app/components/GoldRule';
import { WHATSAPP_NUMBER, WHATSAPP_URL } from '@/app/lib/site';

/** Delivery estimates within India, nearest first: the first is the tile's headline. */
const DELIVERY_KEYS = ['local', 'domestic'];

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
 * Delivery, payment and returns as four parcel tags, one per question a buyer
 * asks before ordering: how soon it ships, how long it takes to arrive, how
 * to pay, and what happens if something goes wrong. Each leads with one fact,
 * so the tiles balance however much sits under it; both policies are linked
 * once, underneath.
 *
 * Every answer comes from the admin Settings (see buildRows), so it always
 * matches checkout and the policy pages. Hidden until the settings load:
 * better no answers than wrong ones.
 *
 * TODO(client): wording to be agreed with the client before launch: the
 * payment tile ("Secure online payment", "UPI, cards and netbanking via
 * Razorpay", "Gift cards accepted"), the returns headline ("Damaged or wrong
 * item? We'll put it right"), the abroad link and the WhatsApp line (the
 * delivery.* keys used below, in locales/en.json and ur.json). The free-
 * delivery amount on the dispatch tile is also undecided: it comes from admin
 * Settings → Delivery.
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
  // Abroad has its own section just below (home/AbroadSection), with zones,
  // prices and times: the tag just points there.
  const abroad = find('abroad');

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
      notes: [
        <span key="nearest" className="italic">
          {nearest.label}
        </span>,
        ...further.map((row) => <Estimate key={row.key} row={row} />),
        ...(abroad
          ? [
              <a
                key="abroad"
                href="#abroad"
                className="underline decoration-current/40 underline-offset-4 transition hover:decoration-current"
              >
                <span className="italic">{abroad.label}</span>: {t('delivery.abroadSeeBelow')}
              </a>,
            ]
          : []),
      ],
    });
  }
  if (payment) {
    // Lead with trust when paying online is on; the methods and any cash on
    // delivery follow. Without online payment, cash on delivery leads.
    const giftCards = settings.giftCards.sellOnline ? [t('delivery.giftCardsAccepted')] : [];
    tiles.push({
      key: 'payment',
      icon: <CreditCard />,
      label: payment.label,
      value: settings.onlinePayments ? t('delivery.securePayment') : payment.values[0],
      notes: settings.onlinePayments
        ? [t('delivery.payOnlineMethods'), ...payment.values.slice(1), ...giftCards]
        : [...payment.values.slice(1), ...giftCards],
    });
  }
  if (returns) {
    tiles.push({
      key: 'returns',
      icon: <RotateCcw />,
      label: returns.label,
      // No change-of-mind returns: say what the shop does do, not what it doesn't.
      value: settings.returns.enabled ? returns.values[0] : t('delivery.returnsPutRight'),
      notes: [t('refundCard.damageValue', { hours: DAMAGE_REPORT_HOURS })],
    });
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <Reveal>
        {/* A size down: the practical page, a quiet beat after Chai Khana's big title. */}
        <h2 className="text-center text-2xl tracking-tight sm:text-3xl">{t('delivery.title')}</h2>
        <GoldRule className="mt-4 max-w-[10rem]" />
      </Reveal>

      <ul className="mt-10 grid gap-4 sm:mt-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {tiles.map((tile, index) => (
          <li key={tile.key}>
            <Reveal delay={index * 80} className="h-full">
              <TileCard tile={tile} index={index} />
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
      {WHATSAPP_NUMBER && (
        <p className="mt-3 text-center text-sm">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 opacity-75 transition hover:text-ember hover:opacity-100"
          >
            <MessageCircle aria-hidden="true" className="h-4 w-4" />
            <span className="underline decoration-border underline-offset-[6px]">
              {t('delivery.askOnWhatsApp')}
            </span>
          </a>
        </p>
      )}
    </section>
  );
}

/** Each tag hangs a little crooked on its string, no two alike. */
const TAG_TILTS = [-2.5, 1.5, -1.5, 2.5];

/** Brown kraft card and its ink, the same in both themes, like the contact letter. */
const KRAFT = '#d9bf93';
const KRAFT_LIGHT = '#ead6b0';
const INK = '#3b2a18';
const STAMP_INK = '#8b3a2a';

/**
 * One tile as a brown parcel tag: corners clipped at the top, a punched and
 * reinforced hole with its string looped through, hanging crooked. The icon
 * is inked on as a round rubber stamp; the label, the leading fact, then its
 * notes under a dotted rule. On hover it swings straight.
 */
function TileCard({ tile, index }: { tile: Tile; index: number }) {
  return (
    <div
      // Crooked only from two columns up: on phones each tag spans the
      // screen, where even a small tilt looks wonky.
      className="group relative h-full origin-top pt-9 transition-transform duration-500 ease-out motion-reduce:transition-none sm:rotate-(--tilt) sm:hover:rotate-0"
      style={{ '--tilt': `${TAG_TILTS[index % TAG_TILTS.length]}deg` } as CSSProperties}
    >
      {/* The string, two strands rising from the hole. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 64 60"
        fill="none"
        stroke="#9c7f52"
        strokeWidth="1.6"
        strokeLinecap="round"
        className="pointer-events-none absolute left-1/2 top-0 z-10 h-[3.75rem] w-16 -translate-x-1/2"
      >
        <path d="M30 57C29 40 22 22 14 2" />
        <path d="M34 57C37 38 44 20 52 4" />
      </svg>

      {/* The shadow sits on a wrapper, as the clipped tag can't cast its own. */}
      <div className="h-full drop-shadow-[0_8px_14px_rgb(var(--shadow-ink)/calc(0.22*var(--shadow-k)))] dark:drop-shadow-[0_10px_18px_rgba(0,0,0,0.5)]">
        <div
          className="relative flex h-full flex-col px-5 pb-6 pt-12 [clip-path:polygon(22px_0,calc(100%-22px)_0,100%_22px,100%_100%,0_100%,0_22px)]"
          style={{ backgroundColor: KRAFT, color: INK }}
        >
          {/* The punched hole, with its ring of reinforcement card. */}
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-4 h-5 w-5 -translate-x-1/2 rounded-full border-[5px] bg-background"
            style={{ borderColor: KRAFT_LIGHT }}
          />

          <div className="flex items-start justify-between gap-3">
            <p className="pt-1 text-sm tracking-caps [font-variant-caps:all-small-caps]">
              {tile.label}
            </p>
            {/* The icon, stamped on in red ink. */}
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 -rotate-12 items-center justify-center rounded-full border-[1.5px] opacity-80 [&>svg]:h-5 [&>svg]:w-5 [&>svg]:stroke-[1.5]"
              style={{ borderColor: STAMP_INK, color: STAMP_INK }}
            >
              {tile.icon}
            </span>
          </div>
          <span
            aria-hidden="true"
            className="mt-2 block h-px"
            style={{ backgroundColor: `${INK}33` }}
          />

          <p className="mt-3 text-balance text-xl leading-snug">{keepRangesTogether(tile.value)}</p>
          {tile.notes.length > 0 && (
            <ul
              className="mt-4 space-y-1 border-t border-dotted pt-3 text-sm leading-6 opacity-80"
              style={{ borderColor: `${INK}55` }}
            >
              {tile.notes.map((note, noteIndex) => (
                <li key={noteIndex}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Keeps a range like "1–2" on one line: without it the line can break after
 * the dash, leaving "Ships within 1–" above "2 business days".
 */
function keepRangesTogether(text: string): string {
  return text.replace(/(\d)\s*([–-])\s*(\d)/g, '$1\u2060$2\u2060$3');
}

/** A further delivery estimate, as "Rest of India: 5–8 business days". */
function Estimate({ row }: { row: FactRow }) {
  return (
    <>
      <span className="italic">{row.label}</span>: {keepRangesTogether(row.values.join(', '))}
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
