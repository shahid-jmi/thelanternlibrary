import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check, Copy, X } from 'lucide-react';
import type { WelcomeOfferTerms } from '@/app/api/types';
import { useCustomer } from '@/app/auth/CustomerContext';
import { useMyWelcomeOffer, useWelcomeOfferTerms } from '@/app/queries/orders';
import { buttonClasses } from '@/app/components/ui/Button';
import ChinarLeaf from '@/app/components/ChinarLeaf';
import LogoLantern from '@/app/components/LogoLantern';
import GoldRule from '@/app/components/GoldRule';
import SprigFrame from '@/app/components/SprigFrame';
import { toast } from '@/app/lib/toast';
import {
  accountLink,
  isQuietPath,
  markWelcomeOfferSeen,
  offerDate,
  offerFigure,
  offerSmallPrint,
  setWelcomeOfferPending,
  welcomeOfferPending,
  welcomeOfferSeen,
} from '@/app/lib/welcomeOffer';

// A beat after the page appears, so it doesn't land before the page does.
const SHOW_AFTER_MS = 1200;

// The voucher's fixed colours (the light theme's rust and cream, as on the
// gift card), so it's the same printed object in both themes.
const VOUCHER_BG = 'linear-gradient(150deg, #7a2418, color-mix(in srgb, #7a2418 70%, #000))';

/**
 * The shop's current offer (the newest usable coupon switched to "Show in the
 * popup"), once per offer per browser, headlined by the coupon's description
 * and drawn as a voucher: a rust ticket stub with the figure, torn along a
 * dotted line from the shop's framed paper. A panel at the bottom on phones
 * (a full-screen box there would bury the page, and Google marks sites down
 * for it), a centred card on larger screens. Never on checkout, the cart,
 * account pages or the admin.
 *
 * - A visitor, and the offer is for signed-in customers: Create account /
 *   Sign in, back to this page afterwards (WelcomeOfferReady then says it's
 *   waiting).
 * - A visitor, and anyone can use it: the code, to copy.
 * - Signed in: the newest offer their next order can have, with its code
 *   (checkout applies it for them).
 */
export default function WelcomeOfferPopup() {
  const { t, i18n } = useTranslation();
  const publicOffer = useWelcomeOfferTerms();
  const { isSignedIn, isLoading } = useCustomer();
  const mine = useMyWelcomeOffer(isSignedIn);
  const { pathname, search } = useLocation();
  const [openId, setOpenId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const quiet = isQuietPath(pathname);

  const terms: WelcomeOfferTerms | null = isLoading
    ? null
    : isSignedIn
      ? (mine.data?.offer ?? null)
      : publicOffer;
  const termsId = terms?.id ?? null;

  useEffect(() => {
    if (!termsId || quiet || welcomeOfferSeen(termsId)) return;
    const timer = window.setTimeout(() => {
      markWelcomeOfferSeen(termsId);
      setOpenId(termsId);
    }, SHOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [termsId, quiet]);

  // Moving to a page it shouldn't cover, or the offer changing, closes it.
  const visible = termsId !== null && openId === termsId && !quiet;
  const close = () => setOpenId(null);

  useEffect(() => {
    if (!visible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [visible]);

  if (!visible || !terms) return null;

  const here = pathname + search;
  const smallPrint = offerSmallPrint(terms, t, i18n.language);
  // A visitor with a signed-in-only offer signs up for it; anyone else gets the code.
  const join = !isSignedIn && terms.signedInOnly;
  const subline = terms.firstOrderOnly
    ? t('welcomeOffer.firstOrder')
    : terms.endsAt
      ? t('welcomeOffer.until', { date: offerDate(terms.endsAt, i18n.language) })
      : null;
  const goToAccount = () => {
    setWelcomeOfferPending(true);
    close();
  };
  const copyCode = async () => {
    if (!terms.code) return;
    try {
      await navigator.clipboard.writeText(terms.code);
      setCopied(true);
    } catch {
      // No clipboard (old browser, or permission refused): the code is on screen.
    }
  };

  return (
    <div className="welcome-offer-backdrop pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:bg-black/55 sm:p-6">
      <div
        role="dialog"
        aria-label={terms.description}
        className="welcome-offer-card pointer-events-auto relative grid w-full overflow-hidden rounded-t-xl shadow-[0_-8px_30px_rgb(0_0_0/0.18)] sm:max-w-[42rem] sm:grid-cols-[15rem_1fr] sm:rounded-lg sm:shadow-[0_30px_70px_-20px_rgb(0_0_0/0.6)]"
      >
        {/* The ticket stub: the figure, for the eye. */}
        <div
          aria-hidden="true"
          className="relative isolate flex items-center gap-5 overflow-hidden px-6 py-5 text-[#fbf3e4] sm:flex-col sm:items-start sm:justify-between sm:px-7 sm:py-8"
          style={{ background: VOUCHER_BG }}
        >
          <ChinarLeaf className="absolute -bottom-12 -end-10 -z-10 w-44 -rotate-[16deg] opacity-20 sm:-bottom-16 sm:-end-14 sm:w-64 rtl:rotate-[16deg]" />
          <LogoLantern className="h-11 w-auto shrink-0 opacity-90 sm:h-14" />
          <div>
            <p className="text-5xl leading-none tabular-nums sm:text-7xl">{offerFigure(terms)}</p>
            <p className="mt-1.5 text-sm uppercase tracking-[0.32em] opacity-90">
              {t('welcomeOffer.off')}
            </p>
            {subline && <p className="mt-0.5 italic opacity-80">{subline}</p>}
          </div>
          {/* Torn off along a dotted line: below on phones, beside from sm. */}
          <span className="absolute inset-x-5 bottom-0 border-b-2 border-dashed border-[#fbf3e4]/40 sm:inset-x-auto sm:inset-y-6 sm:end-0 sm:border-b-0 sm:border-e-2" />
        </div>

        {/* The paper half. */}
        <div className="relative bg-popover px-6 pb-6 pt-5 text-center text-popover-foreground sm:px-10 sm:py-10">
          <SprigFrame small className="hidden inset-2.5 sm:block" />
          <button
            type="button"
            onClick={close}
            aria-label={t('welcomeOffer.close')}
            className="absolute end-3 top-3 z-10 rounded-full p-1.5 opacity-60 transition hover:bg-secondary hover:opacity-100 sm:end-4 sm:top-4"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="text-[12px] uppercase tracking-[0.28em] text-accent">
            {t('welcomeOffer.eyebrow')}
          </p>
          {/* The admin's own words: the coupon's description. */}
          <h2 className="mt-2 text-[1.7rem] leading-tight sm:text-[2rem]">{terms.description}</h2>
          <GoldRule className="mt-3 max-w-[7rem]" />
          <p className="mx-auto mt-4 max-w-xs leading-7 opacity-80">
            {join
              ? t('welcomeOffer.pitchJoin')
              : isSignedIn
                ? t('welcomeOffer.pitchSignedIn')
                : t('welcomeOffer.pitchCode')}
          </p>
          {smallPrint && <p className="mt-1.5 text-xs italic opacity-65">{smallPrint}</p>}

          {join ? (
            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                to={accountLink('register', here)}
                onClick={goToAccount}
                className={buttonClasses({ variant: 'ember', className: 'w-full' })}
              >
                {t('welcomeOffer.createAccount')}
              </Link>
              <p className="text-sm opacity-75">
                {t('welcomeOffer.haveAccount')}{' '}
                <Link
                  to={accountLink('login', here)}
                  onClick={goToAccount}
                  className="text-ember underline decoration-ember/40 underline-offset-4 hover:decoration-ember"
                >
                  {t('welcomeOffer.signIn')}
                </Link>
              </p>
            </div>
          ) : (
            <div className="mt-6 flex flex-col gap-2.5">
              {terms.code && (
                <div className="flex items-stretch overflow-hidden rounded-sm border border-dashed border-accent/60">
                  <span className="flex flex-1 items-center justify-center bg-secondary/60 px-3 py-2 font-mono text-lg tracking-[0.2em]">
                    {terms.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyCode()}
                    className="flex items-center gap-1.5 border-s border-dashed border-accent/60 px-3 text-sm transition hover:text-ember"
                  >
                    {copied ? (
                      <Check aria-hidden="true" className="h-4 w-4 text-ember" />
                    ) : (
                      <Copy aria-hidden="true" className="h-4 w-4" />
                    )}
                    {copied ? t('welcomeOffer.copied') : t('welcomeOffer.copy')}
                  </button>
                </div>
              )}
              <Link
                to="/catalog"
                onClick={close}
                className={buttonClasses({ variant: 'ember', className: 'w-full' })}
              >
                {t('welcomeOffer.browse')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * After the popup sent someone to sign up or sign in: once they're back and
 * signed in, one toast says the offer is waiting (or nothing, if their
 * account can't have it). Renders nothing.
 */
export function WelcomeOfferReady() {
  const { t } = useTranslation();
  const { isSignedIn } = useCustomer();
  // Read on each render: the flag is set on this same page, in the popup,
  // before the sign-up that brings the customer back signed in.
  const pending = isSignedIn && welcomeOfferPending();
  const mine = useMyWelcomeOffer(pending);

  useEffect(() => {
    if (!pending || !mine.data) return;
    setWelcomeOfferPending(false);
    const offer = mine.data.eligible ? mine.data.offer : null;
    if (offer) {
      // Already told: the popup needn't show it again now they're signed in.
      markWelcomeOfferSeen(offer.id);
      toast.success(t('welcomeOffer.ready', { description: offer.description }), {
        duration: 8000,
      });
    }
  }, [pending, mine.data, t]);

  return null;
}
