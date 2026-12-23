import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MapPin, Plus } from 'lucide-react';
import {
  GIFT_NOTE_MAX_LENGTH,
  type CustomerAddress,
  type DeliverySpeed,
  type OrderQuote,
  type PaymentPlan,
  type PublicOrder,
} from '@/app/api/types';
import { addAddress } from '@/app/api/customer';
import { useCustomer } from '@/app/auth/CustomerContext';
import { cn } from '@/app/lib/cn';
import { getErrorMessage } from '@/app/api/client';
import { useCreateOrder } from '@/app/queries/orders';
import { validatePostalCode, validateRegion, validateRequired } from '@/app/lib/validation';
import AddressRegionFields from '@/app/components/AddressRegionFields';
import { HOME_COUNTRY, useCountryOptions } from '@/app/lib/countries';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { FieldInput, FieldTextArea } from '@/app/components/FormField';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import { FormActions, FormCard, FormPanel, FormSection } from '@/app/components/FormLayout';
import { Button, Toggle } from '@/app/components/ui';
import { formatPrice } from '@/app/lib/format';
import { useCart } from '@/app/cart/CartContext';

/**
 * Collects delivery details and places the order for everything in the cart;
 * the page then opens the online payment (or confirms a cash-on-delivery or
 * gift-card-paid order). `onStateChange`
 * lets the page re-quote delivery as soon as a state is picked.
 */
export default function CheckoutForm({
  quote,
  country,
  onCountryChange,
  initialState = '',
  onStateChange,
  paymentPlan,
  onPaymentPlanChange,
  deliverySpeed,
  onDeliverySpeedChange,
  giftWrap,
  onGiftWrapChange,
  onlinePayments,
  onPlaced,
}: {
  /** Priced with the applied coupon, if any; only a code that worked is sent. */
  quote: OrderQuote | undefined;
  /** ISO code; the page re-quotes delivery when it changes. */
  country: string;
  onCountryChange: (country: string) => void;
  /** The state picked in the cart; fills the field until an address does. */
  initialState?: string;
  onStateChange: (state: string) => void;
  paymentPlan: PaymentPlan;
  onPaymentPlanChange: (plan: PaymentPlan) => void;
  deliverySpeed: DeliverySpeed;
  onDeliverySpeedChange: (speed: DeliverySpeed) => void;
  giftWrap: boolean;
  onGiftWrapChange: (giftWrap: boolean) => void;
  /** Paying on the site (Razorpay) is set up. Without it only cash on
   *  delivery, or an order a gift card fully covers, can be placed. */
  onlinePayments: boolean;
  onPlaced: (order: PublicOrder) => void;
}) {
  const { t } = useTranslation();
  const cart = useCart();
  const name = useValidatedField(validateRequired);
  const phone = useValidatedField(validateRequired);
  // Only ever filled from a saved address; checkout has no box for it.
  const [altPhone, setAltPhone] = useState('');
  const [email, setEmail] = useState('');
  const [newsletter, setNewsletter] = useState(false);
  const [giftNote, setGiftNote] = useState('');
  const addressLine = useValidatedField(validateRequired);
  const locality = useValidatedField(validateRequired);
  const city = useValidatedField(validateRequired);
  // Starts with the state picked in the cart; a saved address replaces it.
  const state = useValidatedField(validateRegion(country), initialState);
  const pincode = useValidatedField(validatePostalCode(country));
  const abroad = country !== HOME_COUNTRY;
  const [note, setNote] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  // Open already if gift wrap was switched on earlier (it lives in the parent).
  const [isGift, setIsGift] = useState(giftWrap);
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
    onCountryChange(address.country || HOME_COUNTRY);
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

  const cod = paymentPlan === 'cod';
  // A gift card can cover the whole order: nothing left to pay.
  const nothingDue = quote?.total === 0;
  const payOnline = !cod && !nothingDue;
  // Paying first needs the online payment, which isn't set up yet.
  const paymentUnavailable = payOnline && !onlinePayments;
  const blocked = !quote || !quote.canOrder || paymentUnavailable || Boolean(quote.deliveryError);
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
        state: state.value.trim(),
        pincode: pincode.value.trim(),
        country,
        note: note.trim() || undefined,
        couponCode: quote?.coupon?.code,
        newsletter: newsletter && Boolean(email.trim()),
        giftWrap: giftWrap && Boolean(quote?.giftWrap.available),
        giftNote: giftNote.trim() || undefined,
        giftCardCode: quote?.giftCard?.code,
        paymentPlan,
        // What the quote charged for (standard unless express is offered here).
        deliverySpeed: quote?.deliverySpeed ?? 'standard',
      });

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
          state: state.value.trim(),
          pincode: pincode.value.trim(),
          country,
          isDefault: false,
        })
          .then(setCustomer)
          .catch(() => undefined);
      }
      cart.clear();
      onPlaced(order);
    } catch (requestError) {
      setError(getErrorMessage(requestError) || t('order.error'));
    }
  };

  const total = quote?.total ?? null;
  const editAddress = (field: { onChange: (value: string) => void }) => (value: string) => {
    field.onChange(value);
    setSelectedAddressId(null);
  };

  // A state or pincode from one country means nothing in another.
  const changeCountry = (next: string) => {
    if (next === country) return;
    setSelectedAddressId(null);
    state.set('');
    pincode.set('');
    onStateChange('');
    onCountryChange(next);
  };
  const countries = useCountryOptions(country);

  return (
    <FormCard onSubmit={submit}>
      <FormPanel>
        <div className="flex items-center gap-3">
          <AutumnLeaf className="leaf-shadow h-9 w-9 -rotate-[24deg]" />
          <h2 className="text-xl">{t('order.title')}</h2>
        </div>
        {!isSignedIn && (
          <p className="mt-3 rounded-sm border border-border/70 bg-background/60 p-3 text-sm">
            {t('checkout.signInPrompt')}{' '}
            <Link to="/account/login?next=/checkout" className="text-ember hover:opacity-80">
              {t('account.signIn')}
            </Link>
          </p>
        )}
      </FormPanel>

      <FormSection
        stacked
        title={t('checkout.section.contact')}
        description={t('checkout.section.contactHint')}
      >
        {/* Name and phone side by side from tablets up, like locality and
            city below, so neither box runs the full width of the form. */}
        <div>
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
        {/* No alternate phone box: one number is enough to reach someone. A
            saved address that has one still sends it (see fillAddress). */}
        <div>
          <FieldInput
            id="order-phone"
            type="tel"
            autoComplete="tel"
            label={t('order.phone')}
            hint={abroad ? t('order.phoneAbroadHint') : undefined}
            value={phone.value}
            onChange={phone.onChange}
            onBlur={phone.onBlur}
            error={phone.error ? t(phone.error) : undefined}
          />
        </div>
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

      <FormSection stacked title={t('checkout.section.address')}>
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
        <AddressRegionFields
          idPrefix="order"
          countries={countries}
          country={country}
          onCountryChange={changeCountry}
          state={{
            value: state.value,
            onBlur: state.onBlur,
            error: state.error ? t(state.error) : undefined,
          }}
          onStateChange={(value) => {
            editAddress(state)(value);
            onStateChange(value);
          }}
          pincode={{
            value: pincode.value,
            onBlur: pincode.onBlur,
            error: pincode.error ? t(pincode.error) : undefined,
          }}
          onPincodeChange={editAddress(pincode)}
        />

        {quote?.deliveryError && (
          <p role="alert" className="text-sm text-destructive md:col-span-2">
            {quote.deliveryError}
          </p>
        )}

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

      {quote?.express && (
        <FormSection stacked single title={t('checkout.section.delivery')}>
          <fieldset className="space-y-2">
            <legend className="sr-only">{t('checkout.section.delivery')}</legend>
            {(['standard', 'express'] as const).map((speed) => (
              <label
                key={speed}
                className={`flex cursor-pointer items-start gap-3 rounded-sm border p-3 text-sm transition ${
                  deliverySpeed === speed ? 'border-ember bg-ember/5' : 'border-border'
                }`}
              >
                <input
                  type="radio"
                  name="delivery-speed"
                  value={speed}
                  checked={deliverySpeed === speed}
                  onChange={() => onDeliverySpeedChange(speed)}
                  className="mt-1 accent-ember"
                />
                <span>
                  <span className="block">
                    {speed === 'express'
                      ? t('checkout.deliveryExpress', {
                          fee: formatPrice(quote.express!.surcharge),
                        })
                      : t('checkout.deliveryStandard')}
                  </span>
                  <span className="block text-xs opacity-70">
                    {t('cart.deliveryEstimate', {
                      estimate:
                        speed === 'express' ? quote.express!.estimate : quote.standardEstimate,
                    })}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        </FormSection>
      )}

      {showPaymentChoice && quote && (
        <FormSection stacked single title={t('checkout.section.payment')}>
          <fieldset className="space-y-2">
            <legend className="sr-only">{t('checkout.section.payment')}</legend>
            {(['prepaid', 'cod'] as const).map((plan) => {
              const disabled = plan === 'cod' && !quote.cod.available;
              return (
                <label
                  key={plan}
                  className={`flex cursor-pointer items-start gap-3 rounded-sm border p-3 text-sm transition ${
                    paymentPlan === plan ? 'border-ember bg-ember/5' : 'border-border'
                  } ${disabled ? 'cursor-not-allowed' : ''}`}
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
                  {/* Unavailable: the option's name fades, but the reason
                      under it stays readable. */}
                  <span>
                    <span className={cn('block', disabled && 'opacity-60')}>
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
                          : t('checkout.onlineUnavailable')}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        </FormSection>
      )}

      {/* Gift and note share one section with nothing open by default: most
          orders need neither, so they cost a glance, not two boxes to skip. */}
      <FormSection stacked single title={t('checkout.section.note')}>
        <Toggle
          id="order-is-gift"
          checked={isGift}
          onChange={(checked) => {
            setIsGift(checked);
            // Off again: drop the wrap (and its fee) and the note with it.
            if (!checked) {
              onGiftWrapChange(false);
              setGiftNote('');
            }
          }}
          label={t('gift.isGift')}
        />
        {isGift && (
          <div className="mt-4 space-y-4 border-s-2 border-border/70 ps-4">
            <p className="text-sm opacity-70">{t('gift.sectionHint')}</p>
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
          </div>
        )}

        <div className="mt-5">
          {noteOpen ? (
            <FieldInput
              id="order-note"
              label={t('order.note')}
              hint={t('checkout.section.noteHint')}
              value={note}
              onChange={setNote}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setNoteOpen(true);
                // Straight into the box that just opened.
                requestAnimationFrame(() => document.getElementById('order-note')?.focus());
              }}
              className="inline-flex items-center gap-1.5 text-sm text-ember underline-offset-4 hover:underline"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              {t('checkout.addNote')}
            </button>
          )}
        </div>
      </FormSection>

      <FormActions error={error}>
        <div className="flex w-full flex-col gap-2 max-sm:!h-auto sm:flex-row sm:items-center sm:gap-4">
          <Button
            variant="ember"
            loading={createOrder.isPending}
            disabled={blocked}
            className="h-12 w-full px-6 text-base sm:w-auto"
          >
            {payOnline ? t('order.submitOnline') : t('order.submitCod')}
            {total !== null && <span className="opacity-80">· {formatPrice(total)}</span>}
          </Button>
          <p className="text-center text-xs opacity-70 sm:text-start">
            {cod
              ? t('checkout.codExplain')
              : nothingDue
                ? t('checkout.giftCardCoversExplain')
                : paymentUnavailable
                  ? t('checkout.onlineUnavailable')
                  : t('checkout.onlineExplain')}
          </p>
        </div>
      </FormActions>
    </FormCard>
  );
}
