import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Gift,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Plus,
  UserRound,
  Wallet,
} from 'lucide-react';
import {
  GIFT_NOTE_MAX_LENGTH,
  INDIAN_STATES,
  type CustomerAddress,
  type OrderQuote,
  type PaymentPlan,
  type PublicOrder,
} from '@/app/api/types';
import { addAddress } from '@/app/api/customer';
import { useCustomer } from '@/app/auth/CustomerContext';
import { cn } from '@/app/lib/cn';
import { getErrorMessage } from '@/app/api/client';
import { useCreateOrder } from '@/app/queries/orders';
import { validatePincode, validateRequired } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { FieldInput, FieldSelect, FieldTextArea } from '@/app/components/FormField';
import { FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import { Button, Toggle } from '@/app/components/ui';
import { formatPrice } from '@/app/lib/format';
import { useCart } from '@/app/cart/CartContext';

export interface CustomerDetails {
  name: string;
  phone: string;
  altPhone: string;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  note: string;
}

export function buildWhatsappMessage(order: PublicOrder, customer: CustomerDetails): string {
  return [
    `Order ${order.orderNumber}`,
    '',
    ...order.items.map(
      (item) =>
        `${item.quantity} × ${item.title}${item.subtitle ? ` (${item.subtitle})` : ''}${item.hasPersonalization ? ' (personalized)' : ''} — ${formatPrice(item.lineTotal)}`
    ),
    '',
    `Subtotal: ${formatPrice(order.subtotal)}`,
    order.discount > 0
      ? `Discount${order.couponCode ? ` (${order.couponCode})` : ''}: −${formatPrice(order.discount)}`
      : '',
    `Delivery: ${order.deliveryCharge === 0 ? 'Free' : formatPrice(order.deliveryCharge)}`,
    order.codFee > 0 ? `Cash on delivery fee: ${formatPrice(order.codFee)}` : '',
    order.giftWrapFee > 0 ? `Gift wrap: ${formatPrice(order.giftWrapFee)}` : '',
    order.giftCardAmount > 0
      ? `Gift card (${order.giftCardCode ?? ''}): −${formatPrice(order.giftCardAmount)}`
      : '',
    `Total: ${formatPrice(order.total)}`,
    '',
    `Name: ${customer.name}`,
    `Phone: ${customer.phone}${customer.altPhone ? ` / ${customer.altPhone}` : ''}`,
    `Address: ${customer.addressLine}, ${customer.locality}, ${customer.city}, ${customer.state} - ${customer.pincode}`,
    customer.note ? `Note: ${customer.note}` : '',
    order.giftNote ? `Gift note: ${order.giftNote}` : '',
  ]
    .filter((line, index, all) => line || all[index - 1])
    .join('\n')
    .trim();
}

/**
 * Collects delivery details, places the order for everything in the cart,
 * then hands the customer to WhatsApp to arrange payment. `onStateChange`
 * lets the page re-quote delivery as soon as a state is picked.
 */
export default function CheckoutForm({
  quote,
  whatsappNumber,
  onStateChange,
  paymentPlan,
  onPaymentPlanChange,
  giftWrap,
  onGiftWrapChange,
  onlinePayments,
  onPlaced,
}: {
  /** Priced with the applied coupon, if any; only a code that worked is sent. */
  quote: OrderQuote | undefined;
  whatsappNumber: string;
  onStateChange: (state: string) => void;
  paymentPlan: PaymentPlan;
  onPaymentPlanChange: (plan: PaymentPlan) => void;
  giftWrap: boolean;
  onGiftWrapChange: (giftWrap: boolean) => void;
  /** Pay on the site (Razorpay) instead of over WhatsApp. */
  onlinePayments: boolean;
  /** whatsappUrl is null for cash on delivery: there's no payment to arrange. */
  onPlaced: (order: PublicOrder, whatsappUrl: string | null) => void;
}) {
  const { t } = useTranslation();
  const cart = useCart();
  const name = useValidatedField(validateRequired);
  const phone = useValidatedField(validateRequired);
  const [altPhone, setAltPhone] = useState('');
  const [email, setEmail] = useState('');
  const [newsletter, setNewsletter] = useState(false);
  const [giftNote, setGiftNote] = useState('');
  const addressLine = useValidatedField(validateRequired);
  const locality = useValidatedField(validateRequired);
  const city = useValidatedField(validateRequired);
  const state = useValidatedField(validateRequired);
  const pincode = useValidatedField(validatePincode);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const createOrder = useCreateOrder();
  const { customer, isSignedIn, setCustomer } = useCustomer();
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [saveAddress, setSaveAddress] = useState(true);
  const prefilled = useRef(false);

  const fillAddress = (address: CustomerAddress) => {
    setSelectedAddressId(address._id);
    name.set(address.name);
    phone.set(address.phone);
    setAltPhone(address.altPhone);
    addressLine.set(address.addressLine);
    locality.set(address.locality);
    city.set(address.city);
    state.set(address.state);
    pincode.set(address.pincode);
    onStateChange(address.state);
  };

  const clearAddress = () => {
    setSelectedAddressId(null);
    for (const field of [addressLine, locality, city, state, pincode]) field.set('');
    setAltPhone('');
    onStateChange('');
  };

  // Signed-in customers start with their details and default address filled in.
  useEffect(() => {
    if (!customer || prefilled.current) return;
    prefilled.current = true;
    if (!email) setEmail(customer.email);
    const preferred = customer.addresses.find((item) => item.isDefault) ?? customer.addresses[0];
    if (preferred) {
      fillAddress(preferred);
    } else {
      if (!name.value) name.set(customer.name);
      if (!phone.value && customer.phone) phone.set(customer.phone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per sign-in
  }, [customer]);

  const blocked = !quote || !quote.canOrder;
  const cod = paymentPlan === 'cod';
  // Paying on the site: no WhatsApp hand-off, the page opens the payment.
  const payOnline = onlinePayments && !cod && (quote?.total ?? 0) > 0;
  // Shown when the shop offers COD at all (reason is null only when it's off).
  const showPaymentChoice = Boolean(quote && (quote.cod.available || quote.cod.reason));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = [
      name.validateNow(),
      phone.validateNow(),
      addressLine.validateNow(),
      locality.validateNow(),
      city.validateNow(),
      state.validateNow(),
      pincode.validateNow(),
    ];
    if (errors.some(Boolean)) {
      // The form reveals the first invalid field (revealErrorsOnSubmit).
      return;
    }
    if (blocked) return;

    // Open the tab synchronously, in direct response to the click, so
    // browsers don't treat it as a blocked popup once the await below
    // breaks the "user gesture" chain — then redirect it once the message
    // is ready.
    // Cash on delivery needs no WhatsApp hand-off.
    const whatsappWindow = cod || payOnline ? null : window.open('', '_blank', 'noreferrer');

    setError('');
    try {
      const order = await createOrder.mutateAsync({
        items: cart.orderLines,
        customerName: name.value,
        customerPhone: phone.value,
        customerAltPhone: altPhone.trim() || undefined,
        customerEmail: email.trim() || undefined,
        addressLine: addressLine.value,
        locality: locality.value,
        city: city.value,
        state: state.value,
        pincode: pincode.value,
        note: note.trim() || undefined,
        couponCode: quote?.coupon?.code,
        newsletter: newsletter && Boolean(email.trim()),
        giftWrap: giftWrap && Boolean(quote?.giftWrap.available),
        giftNote: giftNote.trim() || undefined,
        giftCardCode: quote?.giftCard?.code,
        paymentPlan,
      });

      const message = buildWhatsappMessage(order, {
        name: name.value,
        phone: phone.value,
        altPhone: altPhone.trim(),
        addressLine: addressLine.value,
        locality: locality.value,
        city: city.value,
        state: state.value,
        pincode: pincode.value,
        note: note.trim(),
      });
      // No WhatsApp hand-off for cash on delivery, paying on the site, or an
      // order a gift card already paid.
      const url =
        cod || order.payment || order.paymentStatus === 'paid'
          ? null
          : `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

      if (url && whatsappWindow) {
        whatsappWindow.location.href = url;
      } else if (url) {
        window.open(url, '_blank', 'noreferrer');
      }
      // Remember a newly typed address for next time (best effort — the order
      // is already placed, so a failure here is not worth bothering anyone).
      if (
        isSignedIn &&
        !selectedAddressId &&
        saveAddress &&
        (customer?.addresses.length ?? 0) < 10
      ) {
        addAddress({
          label: '',
          name: name.value,
          phone: phone.value,
          altPhone: altPhone.trim(),
          addressLine: addressLine.value,
          locality: locality.value,
          city: city.value,
          state: state.value,
          pincode: pincode.value,
          isDefault: false,
        })
          .then(setCustomer)
          .catch(() => undefined);
      }
      cart.clear();
      onPlaced(order, url);
    } catch (requestError) {
      whatsappWindow?.close();
      setError(getErrorMessage(requestError) || t('order.error'));
    }
  };

  const total = quote?.total ?? null;
  const editAddress = (field: { onChange: (value: string) => void }) => (value: string) => {
    field.onChange(value);
    setSelectedAddressId(null);
  };

  return (
    <FormCard onSubmit={submit}>
      <div className="p-4 sm:p-6">
        <h2 className="text-xl tracking-[0.04em]">{t('order.title')}</h2>
        {!isSignedIn && (
          <p className="mt-3 rounded-sm border border-border/70 bg-background/60 p-3 text-sm">
            {t('checkout.signInPrompt')}{' '}
            <Link to="/account/login?next=/checkout" className="text-ember hover:opacity-80">
              {t('account.signIn')}
            </Link>
          </p>
        )}
      </div>

      <FormSection
        stacked
        icon={UserRound}
        title={t('checkout.section.contact')}
        description={t('checkout.section.contactHint')}
      >
        <div className="md:col-span-2">
          <FieldInput
            id="order-name"
            autoComplete="name"
            label={t('order.name')}
            hint={t('order.nameHint')}
            value={name.value}
            onChange={name.onChange}
            onBlur={name.onBlur}
            error={name.error ? t(name.error) : undefined}
          />
        </div>
        <FieldInput
          id="order-phone"
          type="tel"
          autoComplete="tel"
          label={t('order.phone')}
          value={phone.value}
          onChange={phone.onChange}
          onBlur={phone.onBlur}
          error={phone.error ? t(phone.error) : undefined}
        />
        <FieldInput
          id="order-alt-phone"
          type="tel"
          label={t('order.altPhone')}
          value={altPhone}
          onChange={setAltPhone}
        />
        <div className="md:col-span-2">
          <FieldInput
            id="order-email"
            type="email"
            autoComplete="email"
            label={t('order.email')}
            hint={t('order.emailHint')}
            value={email}
            onChange={setEmail}
          />
          {/* Unticked by default: joining the list is the customer's choice. */}
          <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={newsletter}
              onChange={(event) => setNewsletter(event.target.checked)}
              disabled={!email.trim()}
              className="mt-1 accent-ember"
            />
            <span className={email.trim() ? '' : 'opacity-60'}>
              {t('newsletter.checkoutOptIn')}
            </span>
          </label>
        </div>
      </FormSection>

      <FormSection
        stacked
        icon={MapPin}
        title={t('checkout.section.address')}
        description={t('checkout.section.addressHint')}
      >
        {customer && customer.addresses.length > 0 && (
          <div className="mb-5 md:col-span-2">
            <p className="mb-2 text-sm opacity-85">{t('checkout.savedAddresses')}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {customer.addresses.map((address) => {
                const selected = selectedAddressId === address._id;
                return (
                  <button
                    key={address._id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => fillAddress(address)}
                    className={cn(
                      'flex items-start gap-2.5 rounded-sm border p-3 text-start text-sm transition',
                      selected
                        ? 'border-ember bg-ember/10 shadow-[inset_3px_0_0_var(--ember)] rtl:shadow-[inset_-3px_0_0_var(--ember)]'
                        : 'border-border hover:border-[var(--button-border)] hover:bg-secondary'
                    )}
                  >
                    <MapPin
                      aria-hidden="true"
                      className={cn(
                        'mt-0.5 h-4 w-4 shrink-0',
                        selected ? 'text-ember' : 'opacity-50'
                      )}
                    />
                    <span className="min-w-0">
                      <span className="block">{address.label || address.name}</span>
                      <span className="block truncate text-xs opacity-70">
                        {address.addressLine}, {address.city}
                      </span>
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={selectedAddressId === null}
                onClick={clearAddress}
                className={cn(
                  'flex items-center gap-2.5 rounded-sm border border-dashed p-3 text-start text-sm transition',
                  selectedAddressId === null
                    ? 'border-ember text-ember'
                    : 'border-border hover:bg-secondary'
                )}
              >
                <Plus aria-hidden="true" className="h-4 w-4 shrink-0" />
                {t('checkout.newAddressLabel')}
              </button>
            </div>
          </div>
        )}

        <div className="md:col-span-2">
          <FieldTextArea
            id="order-address-line"
            autoComplete="street-address"
            label={t('order.addressLine')}
            hint={t('order.addressLineHint')}
            value={addressLine.value}
            onChange={editAddress(addressLine)}
            onBlur={addressLine.onBlur}
            error={addressLine.error ? t(addressLine.error) : undefined}
          />
        </div>
        <FieldInput
          id="order-locality"
          autoComplete="address-level3"
          label={t('order.locality')}
          hint={t('order.localityHint')}
          value={locality.value}
          onChange={editAddress(locality)}
          onBlur={locality.onBlur}
          error={locality.error ? t(locality.error) : undefined}
        />
        <FieldInput
          id="order-city"
          autoComplete="address-level2"
          label={t('order.city')}
          value={city.value}
          onChange={editAddress(city)}
          onBlur={city.onBlur}
          error={city.error ? t(city.error) : undefined}
        />
        <FieldSelect
          id="order-state"
          autoComplete="address-level1"
          label={t('order.state')}
          value={state.value}
          onChange={(value) => {
            editAddress(state)(value);
            onStateChange(value);
          }}
          error={state.error ? t(state.error) : undefined}
        >
          <option value="">{t('order.statePlaceholder')}</option>
          {INDIAN_STATES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </FieldSelect>
        <FieldInput
          id="order-pincode"
          autoComplete="postal-code"
          inputMode="numeric"
          maxLength={6}
          label={t('order.pincode')}
          hint={t('order.pincodeHint')}
          value={pincode.value}
          onChange={editAddress(pincode)}
          onBlur={pincode.onBlur}
          error={pincode.error ? t(pincode.error) : undefined}
        />

        {isSignedIn && !selectedAddressId && (
          <div className="md:col-span-2">
            <Toggle
              id="order-save-address"
              checked={saveAddress}
              onChange={setSaveAddress}
              label={t('checkout.saveAddress')}
            />
          </div>
        )}
      </FormSection>

      {showPaymentChoice && quote && (
        <FormSection
          stacked
          single
          icon={Wallet}
          title={t('checkout.section.payment')}
          description={t('checkout.section.paymentHint')}
        >
          <fieldset className="space-y-2">
            <legend className="sr-only">{t('checkout.section.payment')}</legend>
            {(['prepaid', 'cod'] as const).map((plan) => {
              const disabled = plan === 'cod' && !quote.cod.available;
              return (
                <label
                  key={plan}
                  className={`flex cursor-pointer items-start gap-3 rounded-sm border p-3 text-sm transition ${
                    paymentPlan === plan ? 'border-ember bg-ember/5' : 'border-border'
                  } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
                >
                  <input
                    type="radio"
                    name="payment-plan"
                    value={plan}
                    checked={paymentPlan === plan}
                    disabled={disabled}
                    onChange={() => onPaymentPlanChange(plan)}
                    className="mt-1 accent-ember"
                  />
                  <span>
                    <span className="block">
                      {plan === 'cod'
                        ? t('checkout.payCod', { fee: formatPrice(quote.cod.fee) })
                        : onlinePayments
                          ? t('checkout.payOnline')
                          : t('checkout.payFirst')}
                    </span>
                    <span className="block text-xs opacity-70">
                      {plan === 'cod'
                        ? disabled
                          ? quote.cod.reason
                          : t('checkout.payCodHint')
                        : onlinePayments
                          ? t('checkout.payOnlineHint')
                          : t('checkout.payFirstHint')}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        </FormSection>
      )}

      <FormSection
        stacked
        single
        icon={Gift}
        title={t('gift.section')}
        description={t('gift.sectionHint')}
      >
        {quote?.giftWrap.available && (
          <Toggle
            id="order-gift-wrap"
            checked={giftWrap}
            onChange={onGiftWrapChange}
            label={t('gift.wrapToggle', { fee: formatPrice(quote.giftWrap.fee) })}
          />
        )}
        <FieldTextArea
          id="order-gift-note"
          label={t('gift.noteLabel')}
          hint={t('gift.noteHint', { count: giftNote.length, max: GIFT_NOTE_MAX_LENGTH })}
          value={giftNote}
          onChange={(value) => setGiftNote(value.slice(0, GIFT_NOTE_MAX_LENGTH))}
        />
      </FormSection>

      <FormSection
        stacked
        single
        icon={MessageSquareText}
        title={t('checkout.section.note')}
        description={t('checkout.section.noteHint')}
      >
        <FieldInput id="order-note" label={t('order.note')} value={note} onChange={setNote} />
      </FormSection>

      <FormActions error={error}>
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <Button
            loading={createOrder.isPending}
            disabled={blocked}
            className="h-12 w-full px-6 text-base sm:h-11 sm:w-auto sm:text-sm"
          >
            {!createOrder.isPending && !cod && !payOnline && (
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
            )}
            {cod ? t('order.submitCod') : payOnline ? t('order.submitOnline') : t('order.submit')}
            {total !== null && <span className="opacity-80">· {formatPrice(total)}</span>}
          </Button>
          <p className="text-center text-xs italic opacity-60 sm:text-start">
            {cod
              ? t('checkout.codExplain')
              : payOnline
                ? t('checkout.onlineExplain')
                : t('checkout.whatsappExplain')}
          </p>
        </div>
      </FormActions>
    </FormCard>
  );
}
