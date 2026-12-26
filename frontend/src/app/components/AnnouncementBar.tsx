import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Banknote, CreditCard, MessageCircle, Pause, Play, RotateCcw, Truck } from 'lucide-react';
import { usePublicSettings } from '@/app/queries/orders';
import { formatPrice, joinWithAnd } from '@/app/lib/format';
import { WHATSAPP_NUMBER, WHATSAPP_URL } from '@/app/lib/site';
import type { PublicSettings } from '@/app/api/types';
import type { TFunction } from 'i18next';

/** How long each message stays before the next. */
const ROTATE_MS = 5000;

interface Announcement {
  key: string;
  icon: ReactNode;
  text: string;
  /** Optional link outside the site (WhatsApp). */
  href?: string;
  /** Optional page on the site. */
  to?: string;
}

// TODO(client): the strip's messages are placeholders until agreed with the
// client. In particular the free-delivery amount is not decided yet (it comes
// from admin Settings → Delivery → free-delivery threshold, so set it there,
// or clear it to drop that message). Review the wording of every message
// below (banner.* keys in locales/en.json and ur.json), and which ones to
// show at all, before launch.
function buildAnnouncements(settings: PublicSettings | undefined, t: TFunction): Announcement[] {
  const list: Announcement[] = [];
  if (!settings) return list;

  if (settings.freeDeliveryThreshold !== null) {
    list.push({
      key: 'free',
      icon: <Truck />,
      text: t('banner.freeDeliveryAbove', { amount: formatPrice(settings.freeDeliveryThreshold) }),
    });
  }
  // Only promise delivery abroad while the admin has it switched on.
  list.push({
    key: 'reach',
    icon: <Truck />,
    text: settings.international.enabled ? t('banner.worldwide') : t('banner.india'),
    ...(settings.international.enabled ? { to: '/delivery-abroad' } : {}),
  });
  if (settings.onlinePayments) {
    list.push({ key: 'online', icon: <CreditCard />, text: t('banner.payOnline') });
  }
  if (settings.cod.enabled) {
    list.push({
      key: 'cod',
      icon: <Banknote />,
      text: settings.cod.localOnly
        ? t('banner.codLocal', { states: joinWithAnd(settings.localStates, t('delivery.and')) })
        : t('banner.cod'),
    });
  }
  list.push({
    key: 'returns',
    icon: <RotateCcw />,
    text:
      settings.returns.enabled && settings.returns.changeOfMind
        ? t('banner.returnsWithin', { count: settings.returns.windowDays })
        : t('banner.returnsProblems'),
  });
  if (WHATSAPP_NUMBER) {
    list.push({
      key: 'whatsapp',
      icon: <MessageCircle />,
      text: t('banner.whatsapp'),
      href: WHATSAPP_URL,
    });
  }
  return list;
}

/**
 * Shown if settings couldn't be loaded, so the strip never disappears (and
 * the page never jumps up). True whatever the settings say.
 */
function fallbackAnnouncements(t: TFunction): Announcement[] {
  return [{ key: 'india', icon: <Truck />, text: t('banner.india') }];
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * The strip above the nav: the shop's standing promises, one at a time,
 * changing every few seconds, each read from admin Settings so it never
 * promises something the shop has switched off. It scrolls away with the
 * page (Shell keeps only the nav pinned).
 *
 * Moving text must be stoppable (WCAG 2.2.2): the pause button stops it, so
 * does hovering or focusing the strip, and with "reduce motion" on it starts
 * paused.
 *
 * The strip is always there and always one line tall (h-9), even before the
 * settings arrive, so the page below never moves when the messages appear.
 */
export default function AnnouncementBar() {
  const { t } = useTranslation();
  const { data: settings, isPending } = usePublicSettings();
  const built = buildAnnouncements(settings, t);
  const announcements = built.length > 0 || isPending ? built : fallbackAnnouncements(t);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(prefersReducedMotion);
  const [held, setHeld] = useState(false);
  const count = announcements.length;
  const rotating = count > 1 && !paused && !held;

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => setIndex((current) => current + 1), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [rotating]);

  const current = count > 0 ? announcements[index % count] : null;

  return (
    <div
      className="bg-ember text-ember-foreground"
      role="region"
      aria-label={t('banner.label')}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div
        data-testid="announcement-strip"
        className="relative mx-auto flex h-9 max-w-7xl items-center justify-center px-12 sm:px-16 lg:px-20 text-center text-xs sm:text-sm"
      >
        {/* Keyed so each message fades in as it arrives. Empty (but the
            same height) while the settings load. */}
        {current && (
          <p key={current.key} className="announcement-in flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="shrink-0 [&>svg]:h-4 [&>svg]:w-4">
              {current.icon}
            </span>
            {current.to ? (
              <Link to={current.to} className="truncate underline-offset-4 hover:underline">
                {current.text}
              </Link>
            ) : current.href ? (
              <a
                href={current.href}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate underline-offset-4 hover:underline"
              >
                {current.text}
              </a>
            ) : (
              <span className="truncate">{current.text}</span>
            )}
          </p>
        )}
        {count > 1 && (
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? t('banner.play') : t('banner.pause')}
            // Inset by the nav's own side padding, so the button lines up
            // with the cart's edge below it.
            className="absolute end-3 top-1/2 inline-flex sm:end-6 lg:end-8 h-8 w-8 -translate-y-1/2 items-center justify-center rounded-sm opacity-80 transition hover:bg-black/10 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-foreground/60"
          >
            {paused ? (
              <Play aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <Pause aria-hidden="true" className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
