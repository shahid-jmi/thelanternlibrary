import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Armchair, Instagram } from 'lucide-react';
import type { PublicGathering } from '@/app/api/types';
import { useLiveGathering } from '@/app/queries/gatherings';
import { formatEventDate } from '@/app/lib/format';
import Reveal from '@/app/components/Reveal';
import { BotanicalCorner } from '@/app/components/Botanicals';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '@/app/lib/site';
import GatheringRsvpDialog from './GatheringRsvpDialog';

const EXPECT = ['readings', 'swaps', 'letters', 'chai'] as const;
const SMALL_CAPS = '[font-variant-caps:all-small-caps] tracking-wider';

/**
 * Chai Khana ("a house of tea") — small offline gatherings.
 *
 * With no gathering live (set in admin → Chai Khana), the details say
 * "coming soon". With one live, they show its date, venue and seats left,
 * and "Save your seat" opens the registration form. Beside the text, the
 * evening as a letterpress invitation card with a rubber stamp for where
 * booking stands. When the live one is fully booked, the text speaks about
 * the gatherings in general with a "follow us for the next date" line, and
 * the card's stamp says "Fully booked".
 */
export default function ChaiKhanaSection() {
  const { t, i18n } = useTranslation();
  const gathering = useLiveGathering(i18n.language).data ?? null;
  const [rsvpOpen, setRsvpOpen] = useState(false);

  const full = Boolean(gathering && gathering.seatsLeft === 0 && !gathering.registrationOpen);

  return (
    // overflow-x-clip: on narrow phones the tilted card's stamp hangs past the
    // card edge; this keeps it from adding a sideways scroll.
    <section className="mx-auto max-w-6xl overflow-x-clip px-4 py-10 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
      <div className="grid items-center gap-10 sm:gap-14 lg:grid-cols-[6fr_5fr] lg:gap-20">
        <Reveal>
          <p className="mb-4 text-ember">
            {full
              ? t('chaiKhana.eyebrowFull')
              : gathering
                ? t('chaiKhana.eyebrowLive')
                : t('chaiKhana.eyebrow')}
          </p>
          <h2 className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-4xl leading-tight tracking-snug sm:text-6xl">
            {t('chaiKhana.title')}
            <span className="text-2xl text-accent sm:text-4xl" lang={t('chaiKhana.altLang')}>
              {t('chaiKhana.altName')}
            </span>
          </h2>

          {/* Set like a dictionary entry: headword, part of speech, sense. */}
          <p className="mt-5 text-lg leading-8">
            <span className="italic opacity-70">{t('chaiKhana.partOfSpeech')}</span>
            <span className="mx-2 text-accent" aria-hidden="true">
              —
            </span>
            {t('chaiKhana.definition')}
          </p>

          <p className="mt-6 max-w-xl whitespace-pre-line text-[17px] leading-8 opacity-80">
            {full
              ? t('chaiKhana.fullBody')
              : gathering
                ? (gathering.description ?? t('chaiKhana.liveBody'))
                : t('chaiKhana.body')}
          </p>

          <p
            className={`mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-ember ${SMALL_CAPS}`}
          >
            {EXPECT.map((key, index) => (
              <span key={key} className="inline-flex items-center gap-3">
                {index > 0 && <span aria-hidden="true" className="h-1 w-1 rotate-45 bg-accent" />}
                {t(`chaiKhana.expect.${key}`)}
              </span>
            ))}
          </p>

          {full ? (
            <div className="mt-10">
              <p className="text-sm italic opacity-75">{t('chaiKhana.fullNote')}</p>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex items-center gap-2 rounded-sm border border-[var(--button-border)] px-7 py-3.5 text-xs uppercase tracking-label transition hover:border-ember hover:text-ember"
              >
                <Instagram className="h-4 w-4" />
                {t('chaiKhana.followNext', { handle: INSTAGRAM_HANDLE })}
              </a>
            </div>
          ) : gathering ? (
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
              {gathering.registrationOpen ? (
                <button
                  type="button"
                  onClick={() => setRsvpOpen(true)}
                  className="inline-flex items-center gap-2 rounded-sm bg-ember px-7 py-3.5 text-xs uppercase tracking-label text-ember-foreground transition hover:brightness-110"
                >
                  <Armchair className="h-4 w-4" />
                  {t('chaiKhana.saveSeat')}
                </button>
              ) : (
                <p className="text-sm italic opacity-75">
                  {/* A full evening takes the "full" branch above, so this is closed only. */}
                  {t('chaiKhana.closedNote')}
                </p>
              )}
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-xs uppercase tracking-label opacity-70 transition hover:text-ember hover:opacity-100"
              >
                <Instagram className="h-4 w-4" />@{INSTAGRAM_HANDLE}
              </a>
            </div>
          ) : (
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-10 inline-flex items-center gap-2 rounded-sm border border-[var(--button-border)] px-7 py-3.5 text-xs uppercase tracking-label transition hover:border-ember hover:text-ember"
            >
              <Instagram className="h-4 w-4" />
              {t('chaiKhana.follow', { handle: INSTAGRAM_HANDLE })}
            </a>
          )}
        </Reveal>

        <Reveal delay={120}>
          <InvitationCard gathering={gathering} />
        </Reveal>
      </div>

      {gathering && rsvpOpen && (
        <GatheringRsvpDialog gathering={gathering} onClose={() => setRsvpOpen(false)} />
      )}
    </section>
  );
}

function rsvpLabel(gathering: PublicGathering, t: TFunction) {
  if (!gathering.registrationOpen) {
    return gathering.seatsLeft === 0 ? t('chaiKhana.card.full') : t('chaiKhana.card.closed');
  }
  return gathering.seatsLeft === null
    ? t('chaiKhana.card.open')
    : t('chaiKhana.card.seatsLeft', { count: gathering.seatsLeft });
}

function InvitationCard({ gathering }: { gathering: PublicGathering | null }) {
  const { t, i18n } = useTranslation();

  const rows = gathering
    ? [
        {
          label: t('chaiKhana.card.when'),
          value: formatEventDate(gathering.startsAt, i18n.language),
        },
        { label: t('chaiKhana.card.where'), value: gathering.venue },
        { label: t('chaiKhana.card.rsvp'), value: rsvpLabel(gathering, t) },
      ]
    : [
        { label: t('chaiKhana.card.when'), value: t('chaiKhana.card.whenValue') },
        { label: t('chaiKhana.card.where'), value: t('site.location') },
        { label: t('chaiKhana.card.rsvp'), value: t('chaiKhana.card.rsvpValue') },
      ];

  const stamp = !gathering
    ? t('chaiKhana.card.stamp')
    : gathering.registrationOpen
      ? t('chaiKhana.card.stampOpen')
      : gathering.seatsLeft === 0
        ? t('chaiKhana.card.full')
        : t('chaiKhana.card.closed');

  return (
    <div className="relative mx-auto max-w-md">
      <div className="chai-card relative overflow-hidden rounded-sm border border-border bg-card p-2.5 shadow-[0_1px_2px_rgba(46,26,8,0.1),0_14px_32px_rgba(46,26,8,0.16)]">
        {/* Inner rule, as on a letterpress invitation. */}
        <div className="relative border border-accent/50 px-7 pb-9 pt-8 text-center sm:px-10">
          <BotanicalCorner className="pointer-events-none absolute -left-2 -top-2 h-20 w-20 rotate-90 text-accent opacity-35" />
          <BotanicalCorner
            flip
            className="pointer-events-none absolute -right-2 -top-2 h-20 w-20 -rotate-90 text-accent opacity-35"
          />

          <ChaiCup className="mx-auto h-20 w-auto text-accent" />

          <p className={`mt-4 text-sm opacity-70 ${SMALL_CAPS}`}>{t('chaiKhana.card.invited')}</p>
          <p className="mt-1 text-4xl italic text-ember">
            {gathering?.title ?? t('chaiKhana.title')}
          </p>
          <p className="mt-2 italic opacity-75">{t('chaiKhana.card.tagline')}</p>

          <div className="my-6 flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px w-12 bg-accent/50" />
            <span className="h-1.5 w-1.5 rotate-45 bg-accent/70" />
            <span className="h-px w-12 bg-accent/50" />
          </div>

          <dl className="space-y-2.5 text-start">
            {rows.map((row) => (
              <div key={row.label} className="flex items-baseline gap-3">
                <dt className={`w-16 shrink-0 text-sm text-accent ${SMALL_CAPS}`}>{row.label}</dt>
                <span aria-hidden="true" className="flex-1 border-b border-dotted border-border" />
                <dd className="max-w-[60%] text-end italic">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Rubber stamp — thuds onto the card as it scrolls into view. */}
      <div
        className={`chai-stamp pointer-events-none absolute -bottom-5 -right-3 rounded-sm border-[3px] border-ember px-4 py-2 text-center text-ember sm:-right-8 rtl:-left-3 rtl:right-auto sm:rtl:-left-8`}
      >
        <span className="block border border-ember/70 px-3 py-1 text-sm uppercase tracking-wider">
          {stamp}
        </span>
      </div>
    </div>
  );
}

/** A glass of noon chai on a saucer, with steam that rises and fades. */
function ChaiCup({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <g className="chai-steam">
        <path d="M30 26c-3-4 3-7 0-11s3-7 0-10" />
        <path d="M40 24c-3-4 3-7 0-11s3-7 0-10" />
        <path d="M50 26c-3-4 3-7 0-11s3-7 0-10" />
      </g>
      <path d="M20 34h40l-4 24a6 6 0 0 1-6 5H30a6 6 0 0 1-6-5z" />
      <path d="M21.5 42h37" opacity="0.5" />
      <path d="M59 38h4a6 6 0 0 1 0 12h-5.5" />
      <ellipse cx="40" cy="67" rx="26" ry="4.5" />
    </svg>
  );
}
