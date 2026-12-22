import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check, Copy, Gift, Mail, UserRound } from 'lucide-react';
import type {
  CompletedGiftCardPurchase,
  GiftCardPurchasePayload,
  StartedGiftCardPurchase,
} from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { confirmGiftCardPurchase, startGiftCardPurchase } from '@/app/api/giftCards';
import { usePublicSettings } from '@/app/queries/orders';
import { useCustomer } from '@/app/auth/CustomerContext';
import { PaymentDismissed, payWithRazorpay } from '@/app/lib/razorpay';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import { validateEmail } from '@/app/lib/validation';
import PageFrame from '@/app/components/PageFrame';
import Loader from '@/app/components/Loader';
import StatusMessage from '@/app/components/StatusMessage';
import { FieldInput, FieldTextArea } from '@/app/components/FormField';
import { FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import { Button, Eyebrow } from '@/app/components/ui';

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
    return (
      <PageFrame>
        <Loader />
      </PageFrame>
    );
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
  const shown = (key: keyof typeof errors) => (showErrors ? errors[key] : undefined);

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
          : await startGiftCardPurchase(payload);
      pending.current = { key, started };
      const proof = await payWithRazorpay(started.payment);
      setPhase('confirming');
      setDone(await confirmGiftCardPurchase(started._id, proof));
      pending.current = null;
    } catch (cause) {
      setPhase('form');
      if (cause instanceof PaymentDismissed) {
        setNotice(t('giftCardShop.dismissed'));
        return;
      }
      setError(getErrorMessage(cause));
    }
  };

  return (
    <PageFrame>
      <div className="mx-auto max-w-3xl">
        <Eyebrow className="mb-2">{t('giftCardShop.eyebrow')}</Eyebrow>
        <h1 className="text-3xl tracking-snug sm:text-5xl">{t('giftCardShop.title')}</h1>
        <p className="mt-3 max-w-xl italic leading-7 opacity-80">{t('giftCardShop.intro')}</p>

        <div className="mt-8">
          {done ? (
            <GiftCardBought purchase={done} />
          ) : !sale?.sellOnline ? (
            <StatusMessage>
              {t('giftCardShop.notOnline')}{' '}
              <Link to="/contact" className="underline">
                {t('giftCardShop.contactUs')}
              </Link>
            </StatusMessage>
          ) : (
            <FormCard onSubmit={submit}>
              <FormSection
                stacked
                single
                icon={Gift}
                title={t('giftCardShop.section.amount')}
                description={t('giftCardShop.section.amountHint', {
                  min: formatPrice(sale.minAmount),
                  max: formatPrice(sale.maxAmount),
                })}
              >
                <div className="flex flex-wrap gap-2" role="radiogroup">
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
                          'rounded-full border px-4 py-2 text-sm tabular-nums transition',
                          selected
                            ? 'border-ember bg-ember text-ember-foreground'
                            : 'border-border hover:bg-secondary'
                        )}
                      >
                        {choice === 'other' ? t('giftCardShop.otherAmount') : formatPrice(choice)}
                      </button>
                    );
                  })}
                </div>
                {amountChoice === 'other' && (
                  <FieldInput
                    id="gift-amount"
                    type="number"
                    min={String(sale.minAmount)}
                    step="1"
                    label={t('giftCardShop.amountLabel')}
                    value={otherAmount}
                    onChange={setOtherAmount}
                    error={shown('amount')}
                  />
                )}
                {amountChoice !== 'other' && shown('amount') && (
                  <p className="text-sm text-destructive">{shown('amount')}</p>
                )}
              </FormSection>

              <FormSection
                icon={Mail}
                title={t('giftCardShop.section.recipient')}
                description={t('giftCardShop.section.recipientHint')}
              >
                <fieldset className="space-y-2 md:col-span-2">
                  <legend className="sr-only">{t('giftCardShop.section.recipient')}</legend>
                  {(['recipient', 'buyer'] as const).map((option) => (
                    <label
                      key={option}
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-sm border p-3 text-sm transition',
                        deliverTo === option ? 'border-ember bg-ember/5' : 'border-border'
                      )}
                    >
                      <input
                        type="radio"
                        name="gift-deliver-to"
                        value={option}
                        checked={deliverTo === option}
                        onChange={() => setDeliverTo(option)}
                        className="mt-1 accent-ember"
                      />
                      <span>
                        <span className="block">{t(`giftCardShop.deliverTo.${option}`)}</span>
                        <span className="block text-xs opacity-70">
                          {t(`giftCardShop.deliverTo.${option}Hint`)}
                        </span>
                      </span>
                    </label>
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
                icon={UserRound}
                title={t('giftCardShop.section.buyer')}
                description={t('giftCardShop.section.buyerHint')}
              >
                <FieldInput
                  id="gift-buyer-name"
                  autoComplete="name"
                  label={t('order.name')}
                  value={buyerName}
                  onChange={setBuyerName}
                  error={shown('buyerName')}
                />
                <FieldInput
                  id="gift-buyer-email"
                  type="email"
                  autoComplete="email"
                  label={t('giftCardShop.buyerEmail')}
                  value={buyerEmail}
                  onChange={setBuyerEmail}
                  error={shown('buyerEmail')}
                />
              </FormSection>

              <FormActions error={error || undefined}>
                <Button loading={phase !== 'form'} disabled={phase !== 'form'}>
                  {phase === 'confirming'
                    ? t('giftCardShop.confirming')
                    : t('giftCardShop.pay', {
                        amount: amountValid ? formatPrice(amount) : '',
                      })}
                </Button>
                {notice && <p className="text-sm opacity-75">{notice}</p>}
              </FormActions>
            </FormCard>
          )}
        </div>
        {sale?.sellOnline && !done && (
          <p className="mt-4 text-xs leading-6 opacity-65">{t('giftCardShop.terms')}</p>
        )}
      </div>
    </PageFrame>
  );
}

function GiftCardBought({ purchase }: { purchase: CompletedGiftCardPurchase }) {
  const { t, i18n } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!purchase.code) return;
    await navigator.clipboard?.writeText(purchase.code).catch(() => undefined);
    setCopied(true);
  };

  return (
    <div className="rounded-sm border border-border bg-card p-6 text-center sm:p-10">
      <Gift aria-hidden="true" className="mx-auto h-10 w-10 text-ember" />
      <h2 className="mt-4 text-2xl tracking-snug">{t('giftCardShop.doneTitle')}</h2>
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
            aria-label={t('giftCardShop.copyCode')}
          >
            {purchase.code}
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4 opacity-70" />}
          </button>
          {purchase.expiresAt && (
            <p className="mt-3 text-xs opacity-65">
              {t('giftCardShop.validUntil', {
                date: new Date(purchase.expiresAt).toLocaleDateString(i18n.language, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                }),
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
