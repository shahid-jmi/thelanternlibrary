import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check, PartyPopper } from 'lucide-react';
import { useCustomer } from '@/app/auth/CustomerContext';
import { useMyWelcomeOffer, useWelcomeOfferTerms } from '@/app/queries/orders';
import { Button } from '@/app/components/ui';
import { accountLink, offerSmallPrint, setWelcomeOfferPending } from '@/app/lib/welcomeOffer';
import { cn } from '@/app/lib/cn';

/**
 * The shop's current offer at checkout, above the codes box, headlined by the
 * coupon's description.
 * - A guest, and it's for signed-in customers: create an account or sign in
 *   (links come back here; the cart and what they typed are kept).
 * - A guest, and anyone can use it: its code, with Apply.
 * - Signed in, and their next order can have it: applied by itself once, with
 *   a line saying so; if they take it off, a button puts it back.
 * - Anyone else: nothing.
 * The server checks it again when the order is placed.
 */
export default function WelcomeOfferCard({
  appliedCode,
  onApply,
  className,
}: {
  appliedCode: string;
  onApply: (code: string) => void;
  className?: string;
}) {
  const { t, i18n } = useTranslation();
  const publicOffer = useWelcomeOfferTerms();
  const { isSignedIn, isLoading } = useCustomer();
  const mine = useMyWelcomeOffer(isSignedIn);
  const offer = isSignedIn && mine.data?.eligible ? mine.data.offer : null;

  // Applied for a signed-in customer once, when it first becomes theirs and
  // no other code is in.
  const autoApplied = useRef(false);
  useEffect(() => {
    if (!offer || autoApplied.current) return;
    autoApplied.current = true;
    if (!appliedCode) onApply(offer.code);
  }, [offer, appliedCode, onApply]);

  const box = cn(
    'flex items-start gap-3 rounded-sm border border-gold/50 bg-gold/10 p-3 text-sm',
    className
  );
  const icon = <PartyPopper aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-accent" />;
  const link = 'underline underline-offset-2 hover:text-ember';

  if (isLoading) return null;

  if (!isSignedIn) {
    if (!publicOffer) return null;
    const smallPrint = offerSmallPrint(publicOffer, t, i18n.language);
    if (publicOffer.signedInOnly || !publicOffer.code) {
      return (
        <div className={box}>
          {icon}
          <div className="min-w-0 flex-1">
            <p>
              <span className="font-medium">{publicOffer.description}</span>{' '}
              <Link
                to={accountLink('register', '/checkout')}
                onClick={() => setWelcomeOfferPending(true)}
                className={link}
              >
                {t('welcomeOffer.createAccountLower')}
              </Link>{' '}
              {t('welcomeOffer.or')}{' '}
              <Link
                to={accountLink('login', '/checkout')}
                onClick={() => setWelcomeOfferPending(true)}
                className={link}
              >
                {t('welcomeOffer.signInLower')}
              </Link>{' '}
              {t('welcomeOffer.toUseIt')}
            </p>
            {smallPrint && <p className="text-xs opacity-70">{smallPrint}</p>}
          </div>
        </div>
      );
    }
    if (appliedCode === publicOffer.code) return null;
    const code = publicOffer.code;
    return (
      <div className={box}>
        {icon}
        <div className="min-w-0 flex-1">
          <p>
            <span className="font-medium">{publicOffer.description}</span> ·{' '}
            <span className="font-mono tracking-wider">{code}</span>
          </p>
          {smallPrint && <p className="text-xs opacity-70">{smallPrint}</p>}
        </div>
        <Button size="sm" variant="outline" onClick={() => onApply(code)}>
          {t('welcomeOffer.apply')}
        </Button>
      </div>
    );
  }

  if (!offer) return null;

  const smallPrint = offerSmallPrint(offer, t, i18n.language);
  const applied = appliedCode === offer.code;

  return (
    <div className={box} role="status">
      {applied ? <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ember" /> : icon}
      <div className="min-w-0 flex-1">
        <p>
          {applied && <span className="opacity-75">{t('welcomeOffer.appliedPrefix')} </span>}
          <span className="font-medium">{offer.description}</span>
        </p>
        {smallPrint && <p className="text-xs opacity-70">{smallPrint}</p>}
      </div>
      {!applied && (
        <Button size="sm" variant="outline" onClick={() => onApply(offer.code)}>
          {t('welcomeOffer.apply')}
        </Button>
      )}
    </div>
  );
}
