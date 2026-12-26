import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PageSkeleton } from '@/app/components/Skeletons';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check, Copy } from 'lucide-react';
import type {
  CompletedGiftCardPurchase,
  GiftCardPurchasePayload,
  StartedGiftCardPurchase,
} from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { confirmGiftCardPurchase, startGiftCardPurchase } from '@/app/api/giftCards';
import { checkoutKeyFor, clearCheckoutKey, isKeyReused } from '@/app/lib/checkoutKey';
import { usePublicSettings } from '@/app/queries/orders';
import { useCustomer } from '@/app/auth/CustomerContext';
import { PaymentDismissed, payWithRazorpay } from '@/app/lib/razorpay';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import { validateEmail } from '@/app/lib/validation';
import ChinarLeaf from '@/app/components/ChinarLeaf';
import GiftCardPreview from '@/app/components/GiftCardPreview';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import { FieldInput, FieldTextArea } from '@/app/components/FormField';
import { FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import { Button, ChoiceCard, CHOICE_OFF, CHOICE_ON } from '@/app/components/ui';
import { SHEET } from '@/app/components/FormLayout';

// Suggested amounts; only those within the shop's range are offered.
const PRESETS = [500, 1000, 2000, 5000];
const MESSAGE_MAX = 300;

type Phase = 'form' | 'paying' | 'confirming';

/** Buy a gift card: pick an amount, say who it's for, pay online. */
export default function GiftCardsPage() {
  const { t } = useTranslation();
  const settingsQuery = usePublicSettings();
  const sale = settingsQuery.data?.giftCards;
  usePageMeta({
    title: t('giftCardShop.title'),
    description: t('giftCardShop.intro'),
    path: '/gift-cards',
    // Nothing to buy here while online sale is switched off.
    noindex: settingsQuery.isSuccess && !sale?.sellOnline,
  });

  const { customer } = useCustomer();
  const [amountChoice, setAmountChoice] = useState<number | 'other'>(1000);
  const [otherAmount, setOtherAmount] = useState('');
  const [deliverTo, setDeliverTo] = useState<'recipient' | 'buyer'>('recipient');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [message, setMessage] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  // Fields already left once: their mistakes show straight away, as elsewhere.
  const [touched, setTouched] = useState<Partial<Record<string, boolean>>>({});
  const leave = (key: string) => () => setTouched((current) => ({ ...current, [key]: true }));
  const [phase, setPhase] = useState<Phase>('form');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [done, setDone] = useState<CompletedGiftCardPurchase | null>(null);
  // A purchase whose payment was closed: paying again reuses it if nothing changed.
  const pending = useRef<{ key: string; started: StartedGiftCardPurchase } | null>(null);
  const prefilled = useRef(false);

  // Signed-in customers start with their own name and email.
  useEffect(() => {
    if (!customer || prefilled.current) return;
    prefilled.current = true;
    setBuyerName((current) => current || customer.name);
    setBuyerEmail((current) => current || customer.email);
  }, [customer]);

  if (settingsQuery.isLoading) {
    return <PageSkeleton />;
  }

  const presets = sale
    ? PRESETS.filter((value) => value >= sale.minAmount && value <= sale.maxAmount)
    : [];
  const amount = amountChoice === 'other' ? Number(otherAmount) : amountChoice;
  const amountValid =
    Boolean(sale) &&
    Number.isInteger(amount) &&
    amount >= (sale?.minAmount ?? 0) &&
    amount <= (sale?.maxAmount ?? 0);

  const errors = {
    amount: amountValid
      ? undefined
      : t('giftCardShop.amountInvalid', {
          min: formatPrice(sale?.minAmount ?? 0),
          max: formatPrice(sale?.maxAmount ?? 0),
        }),
    recipientEmail:
      deliverTo === 'recipient' && validateEmail(recipientEmail)
        ? t('validation.emailInvalid')
        : undefined,
    buyerName: buyerName.trim() ? undefined : t('validation.required'),
    buyerEmail: validateEmail(buyerEmail) ? t('validation.emailInvalid') : undefined,
  };
  const shown = (key: keyof typeof errors) =>
    showErrors || touched[key] ? errors[key] : undefined;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setShowErrors(true);
    setError('');
    setNotice('');
    if (Object.values(errors).some(Boolean)) return;

    const payload: GiftCardPurchasePayload = {
      amount,
      buyerName: buyerName.trim(),
      buyerEmail: buyerEmail.trim(),
      recipientName: recipientName.trim(),
      recipientEmail: deliverTo === 'recipient' ? recipientEmail.trim() : '',
      deliverTo,
      message: message.trim(),
    };
    const key = JSON.stringify(payload);
    setPhase('paying');
    try {
      const started =
        pending.current?.key === key
          ? pending.current.started
          : await startGiftCardPurchase(payload, checkoutKeyFor('gift-card', payload));
      pending.current = { key, started };
      const proof = await payWithRazorpay(started.payment);
      setPhase('confirming');
      setDone(await confirmGiftCardPurchase(started._id, proof));
      pending.current = null;
      clearCheckoutKey('gift-card');
    } catch (cause) {
      setPhase('form');
      if (cause instanceof PaymentDismissed) {
        setNotice(t('giftCardShop.dismissed'));
        return;
      }
      if (isKeyReused(cause)) clearCheckoutKey('gift-card');
      setError(getErrorMessage(cause));
    }
  };

  const selling = Boolean(sale?.sellOnline) && !done;
  const destination =
    deliverTo === 'recipient'
      ? recipientEmail.trim() && !errors.recipientEmail
        ? t('giftCardShop.sendsTo', { email: recipientEmail.trim() })
        : t('giftCardShop.sendsToThem')
      : buyerEmail.trim() && !errors.buyerEmail
        ? t('giftCardShop.sendsToYouAt', { email: buyerEmail.trim() })
        : t('giftCardShop.sendsToYou');

  return (
    <div className="relative isolate overflow-x-clip">
      <ChinarLeaf className="pointer-events-none absolute -end-[170px] top-[60px] -z-10 w-[480px] -rotate-[16deg] text-gold opacity-20 lg:-end-[220px] lg:top-[20px] lg:w-[720px] lg:opacity-30 rtl:rotate-[16deg]" />
      <PageFrame>
        <div className={cn('mx-auto', selling ? 'max-w-6xl' : 'max-w-3xl')}>
          <h1 className="text-3xl tracking-snug sm:text-5xl">{t('giftCardShop.title')}</h1>
          <p className="mt-3 max-w-xl leading-7 opacity-80">{t('giftCardShop.intro')}</p>

          <div className="mt-8">
            {done ? (
              <GiftCardBought purchase={done} recipientName={recipientName} />
            ) : !sale?.sellOnline ? (
              <StatusMessage>
                {t('giftCardShop.notOnline')}{' '}
                <Link to="/contact" className="underline">
                  {t('giftCardShop.contactUs')}
                </Link>
              </StatusMessage>
            ) : (
              <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-12">
                {/* The card itself: above the form on phones, beside it (and
                  following the scroll) on wide screens. */}
                <aside className="mx-auto w-full max-w-md lg:sticky lg:top-32 lg:order-last">
                  <GiftCardPreview
                    amount={amountValid ? amount : null}
                    recipientName={recipientName}
                  />
                  {/* Wide screens only: on phones it would grow out of sight
                    above the message box and push the form down mid-typing. */}
                  <div
                    aria-hidden="true"
                    className="mx-5 hidden rounded-b-sm border border-t-0 border-border bg-card px-6 pb-5 pt-6 lg:block"
                  >
                    <p
                      className={cn(
                        'whitespace-pre-line italic leading-7 [overflow-wrap:anywhere]',
                        !message.trim() && 'opacity-55'
                      )}
                    >
                      {message.trim() || t('giftCardShop.preview.messagePlaceholder')}
                    </p>
                    {buyerName.trim() && (
                      <p className="-mx-3 mt-1 truncate px-3 text-end text-sm leading-[2.6] text-ember">
                        {t('giftCardShop.preview.from', { name: buyerName.trim() })}
                      </p>
                    )}
                  </div>
                  <p className="mt-4 text-center text-xs leading-5 opacity-65">
                    {t('giftCardShop.preview.note')}
                  </p>
                </aside>
                <div>
                  <FormCard paper onSubmit={submit}>
                    <FormSection
                      stacked
                      single
                      title={t('giftCardShop.section.amount')}
                      description={t('giftCardShop.section.amountHint', {
                        min: formatPrice(sale.minAmount),
                        max: formatPrice(sale.maxAmount),
                      })}
                    >
                      <div
                        className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-3"
                        role="radiogroup"
                        aria-label={t('giftCardShop.section.amount')}
                      >
                        {[...presets, 'other' as const].map((choice) => {
                          const selected = amountChoice === choice;
                          return (
                            <button
                              key={choice}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => setAmountChoice(choice)}
                              className={cn(
                                'flex min-h-14 items-center max-sm:last:col-span-2 justify-center rounded-lg border bg-card px-2 py-2 text-center leading-tight tabular-nums transition',
                                choice === 'other' ? 'text-sm' : 'text-lg',
                                // Picked like the choices below: a rust edge, no
                                // fill, so Pay stays the one filled button.
                                selected ? cn(CHOICE_ON, 'text-[color:var(--leaf)]') : CHOICE_OFF
                              )}
                            >
                              {choice === 'other'
                                ? t('giftCardShop.otherAmount')
                                : formatPrice(choice)}
                            </button>
                          );
                        })}
                      </div>
                      {amountChoice === 'other' && (
                        <div className="mt-5 max-w-60">
                          <FieldInput
                            id="gift-amount"
                            adornment="₹"
                            type="number"
                            min={String(sale.minAmount)}
                            step="1"
                            label={t('giftCardShop.amountLabel')}
                            value={otherAmount}
                            onChange={setOtherAmount}
                            onBlur={leave('amount')}
                            error={shown('amount')}
                          />
                        </div>
                      )}
                      {amountChoice !== 'other' && shown('amount') && (
                        <p className="mt-3 text-sm text-destructive">{shown('amount')}</p>
                      )}
                    </FormSection>

                    <FormSection
                      stacked
                      title={t('giftCardShop.section.recipient')}
                      description={t('giftCardShop.section.recipientHint')}
                    >
                      <fieldset className="mb-6 grid gap-3 sm:grid-cols-2 md:col-span-2">
                        <legend className="sr-only">{t('giftCardShop.section.recipient')}</legend>
                        {(['recipient', 'buyer'] as const).map((option) => (
                          <ChoiceCard
                            key={option}
                            name="gift-deliver-to"
                            value={option}
                            checked={deliverTo === option}
                            onChange={() => setDeliverTo(option)}
                          >
                            <span className="block">{t(`giftCardShop.deliverTo.${option}`)}</span>
                            <span className="block text-xs opacity-70">
                              {t(`giftCardShop.deliverTo.${option}Hint`)}
                            </span>
                          </ChoiceCard>
                        ))}
                      </fieldset>
                      <FieldInput
                        id="gift-recipient-name"
                        autoComplete="off"
                        label={t('giftCardShop.recipientName')}
                        value={recipientName}
                        onChange={setRecipientName}
                      />
                      {deliverTo === 'recipient' && (
                        <FieldInput
                          id="gift-recipient-email"
                          type="email"
                          autoComplete="off"
                          label={t('giftCardShop.recipientEmail')}
                          value={recipientEmail}
                          onChange={setRecipientEmail}
                          onBlur={leave('recipientEmail')}
                          error={shown('recipientEmail')}
                        />
                      )}
                      <div className="md:col-span-2">
                        <FieldTextArea
                          id="gift-message"
                          label={t('giftCardShop.message')}
                          hint={t('giftCardShop.messageHint', {
                            count: MESSAGE_MAX - message.length,
                          })}
                          value={message}
                          onChange={(value) => setMessage(value.slice(0, MESSAGE_MAX))}
                        />
                      </div>
                    </FormSection>

                    <FormSection
                      stacked
                      title={t('giftCardShop.section.buyer')}
                      description={t('giftCardShop.section.buyerHint')}
                    >
                      <FieldInput
                        id="gift-buyer-name"
                        autoComplete="name"
                        label={t('order.name')}
                        value={buyerName}
                        onChange={setBuyerName}
                        onBlur={leave('buyerName')}
                        error={shown('buyerName')}
                      />
                      <FieldInput
                        id="gift-buyer-email"
                        type="email"
                        autoComplete="email"
                        label={t('giftCardShop.buyerEmail')}
                        value={buyerEmail}
                        onChange={setBuyerEmail}
                        onBlur={leave('buyerEmail')}
                        error={shown('buyerEmail')}
                      />
                    </FormSection>

                    <FormActions error={error || undefined} align="start">
                      <Button
                        loading={phase !== 'form'}
                        disabled={phase !== 'form'}
                        variant="ember"
                        size="page"
                        className="w-full sm:w-auto sm:min-w-[20rem]"
                      >
                        {phase === 'confirming'
                          ? t('giftCardShop.confirming')
                          : t('giftCardShop.pay', {
                              amount: amountValid ? formatPrice(amount) : '',
                            })}
                      </Button>
                      {/* Where the card goes, said before paying, so a
                          mistyped address can be caught: centred under the
                          button, as small print. */}
                      <div className="flex max-w-md flex-col gap-1 text-sm italic leading-6">
                        <p className="opacity-80">{destination}</p>
                        {notice && <p className="opacity-75">{notice}</p>}
                      </div>
                    </FormActions>
                  </FormCard>
                  <p className="mt-4 text-xs leading-6 opacity-65">{t('giftCardShop.terms')}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </PageFrame>
    </div>
  );
}

function GiftCardBought({
  purchase,
  recipientName,
}: {
  purchase: CompletedGiftCardPurchase;
  recipientName: string;
}) {
  const { t, i18n } = useTranslation();
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    if (!purchase.code) return;
    try {
      await navigator.clipboard.writeText(purchase.code);
      setCopied('copied');
    } catch {
      // The code stays on screen to write down or select.
      setCopied('failed');
    }
  };

  return (
    <div className={cn(SHEET, 'p-6 text-center sm:p-10')}>
      <div className="mx-auto max-w-sm">
        <GiftCardPreview amount={purchase.amount} recipientName={recipientName} />
      </div>
      <h2 className="mt-8 text-2xl tracking-snug">{t('giftCardShop.doneTitle')}</h2>
      <p className="mx-auto mt-2 max-w-md leading-7 opacity-80">
        {t('giftCardShop.doneBody', {
          amount: formatPrice(purchase.amount),
          email: purchase.emailedTo,
        })}
      </p>
      {purchase.code ? (
        <>
          <button
            type="button"
            onClick={copy}
            className="mx-auto mt-6 flex items-center gap-2 rounded-sm border border-dashed border-ember px-5 py-3 font-mono text-lg tracking-wider text-ember transition hover:bg-ember/5"
            aria-label={t('giftCardShop.copyCodeLabel', { code: purchase.code })}
          >
            {purchase.code}
            {copied === 'copied' ? (
              <Check aria-hidden="true" className="h-4 w-4" />
            ) : (
              <Copy aria-hidden="true" className="h-4 w-4 opacity-70" />
            )}
          </button>
          <p role="status" className="mt-2 text-xs opacity-70">
            {copied === 'copied'
              ? t('giftCardShop.codeCopied')
              : copied === 'failed'
                ? t('giftCardShop.copyFailed')
                : ''}
          </p>
          {purchase.expiresAt && (
            <p className="mt-3 text-xs opacity-65">
              {t('giftCardShop.validUntil', {
                // Indian date order ("24 December 2027"), as elsewhere.
                date: new Date(purchase.expiresAt).toLocaleDateString(
                  i18n.language === 'ur' ? 'ur-IN' : 'en-IN',
                  {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  }
                ),
              })}
            </p>
          )}
        </>
      ) : (
        <p className="mt-4 text-sm opacity-75">{t('giftCardShop.codeLater')}</p>
      )}
      <p className="mt-2 text-xs opacity-65">
        {t('giftCardShop.reference', { reference: purchase.reference })}
      </p>
      <Link to="/catalog" className="mt-6 inline-block text-sm text-ember underline">
        {t('cart.browse')}
      </Link>
    </div>
  );
}
