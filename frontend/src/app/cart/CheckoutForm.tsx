import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Trans, useTranslation } from 'react-i18next';
import { Info, MapPin, Pencil, Plus } from 'lucide-react';
import {
  GIFT_NOTE_MAX_LENGTH,
  type CustomerAddress,
  type DeliverySpeed,
  type OrderQuote,
  type PaymentPlan,
  type PublicOrder,
} from '@/app/api/types';
import { addAddress, updateAddress } from '@/app/api/customer';
import { useCustomer } from '@/app/auth/CustomerContext';
import { cn } from '@/app/lib/cn';
import { getErrorMessage } from '@/app/api/client';
import { checkoutKeyFor, clearCheckoutKey, isKeyReused } from '@/app/lib/checkoutKey';
import { useCreateOrder, useNewsletterOpen } from '@/app/queries/orders';
import {
  validateEmail,
  validatePostalCode,
  validateRegion,
  validateRequired,
} from '@/app/lib/validation';
import AddressRegionFields from '@/app/components/AddressRegionFields';
import PhoneField from '@/app/components/PhoneField';
import { validatePhoneNumber } from '@/app/lib/phone';
import { HOME_COUNTRY, regionLine, useCountryOptions } from '@/app/lib/countries';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { FieldInput, FieldTextArea } from '@/app/components/FormField';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import { FormActions, FormCard, FormPanel, FormSection } from '@/app/components/FormLayout';
import { Button, ChoiceCard, CHOICE_OFF, CHOICE_ON, Toggle } from '@/app/components/ui';
import { formatPrice } from '@/app/lib/format';
import { useCart } from '@/app/cart/CartContext';
import {
  clearCheckoutDraft,
  readCheckoutDraft,
  writeCheckoutDraft,
} from '@/app/cart/checkoutDraft';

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
  paymentSwitched = false,
  deliverySpeed,
  onDeliverySpeedChange,
  deliverySwitched = false,
  giftWrap,
  onGiftWrapChange,
  onlinePayments,
  priceCheckFailed = false,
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
  /** The page moved the order off cash on delivery (it stopped applying). */
  paymentSwitched?: boolean;
  deliverySpeed: DeliverySpeed;
  onDeliverySpeedChange: (speed: DeliverySpeed) => void;
  /** The page moved the order off express (not offered to this address). */
  deliverySwitched?: boolean;
  giftWrap: boolean;
  onGiftWrapChange: (giftWrap: boolean) => void;
  /** Paying on the site (Razorpay) is set up. Without it only cash on
   *  delivery, or an order a gift card fully covers, can be placed. */
  onlinePayments: boolean;
  /** The price check failed with nothing to show (the page offers Retry). */
  priceCheckFailed?: boolean;
  onPlaced: (order: PublicOrder) => void;
}) {
  const { t, i18n } = useTranslation();
  const cart = useCart();
  // What was typed here earlier in this tab (back from the cart, a reload).
  const [draft] = useState(() => readCheckoutDraft<CheckoutDraft>());
  const name = useValidatedField(validateRequired, draft?.name);
  // A number the courier can ring, with its country code, checked when the box is left.
  const phone = useValidatedField(validatePhoneNumber, draft?.phone);
  // Only ever filled from a saved address; checkout has no box for it.
  const [altPhone, setAltPhone] = useState(draft?.altPhone ?? '');
  // Optional, but a mistyped address is caught here, not by the server later.
  const emailField = useValidatedField(validateEmail, draft?.email);
  const email = emailField.value;
  const setEmail = emailField.set;
  const [newsletter, setNewsletter] = useState(draft?.newsletter ?? false);
  // The opt-in is offered only while the shop has the newsletter switched on.
  const newsletterOpen = useNewsletterOpen();
  const [giftNote, setGiftNote] = useState(draft?.giftNote ?? '');
  const addressLine = useValidatedField(validateRequired, draft?.addressLine);
  const locality = useValidatedField(validateRequired, draft?.locality);
  const city = useValidatedField(validateRequired, draft?.city);
  // Starts with the state picked in the cart; a saved address replaces it.
  const state = useValidatedField(validateRegion(country), draft?.state || initialState);
  const pincode = useValidatedField(validatePostalCode(country), draft?.pincode);
  const [note, setNote] = useState(draft?.note ?? '');
  const [noteOpen, setNoteOpen] = useState(Boolean(draft?.note));
  // Open already if gift wrap was switched on earlier (it lives in the parent).
  const [isGift, setIsGift] = useState(giftWrap || Boolean(draft?.isGift));
  // The wrap choice from before "This is a gift" went off, to put back when
  // it comes on again (the note is simply kept, and not sent while off).
  const wrapBeforeOff = useRef(false);
  const [error, setError] = useState('');
  const createOrder = useCreateOrder();
  const { customer, isSignedIn, setCustomer } = useCustomer();
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    draft?.selectedAddressId ?? null
  );
  // A saved address changed here stays the chosen one, marked as edited: the
  // customer is correcting their address, not starting a new one. Off by
  // default, the changes are for this order only (a gift to someone else's
  // door shouldn't overwrite home).
  const [addressEdited, setAddressEdited] = useState(draft?.addressEdited ?? false);
  const [updateSaved, setUpdateSaved] = useState(draft?.updateSaved ?? false);
  // A chosen saved address shows as a short summary until Edit is pressed.
  const [editingSaved, setEditingSaved] = useState(Boolean(draft?.addressEdited));
  const addressFolded = Boolean(selectedAddressId) && !editingSaved;
  const [saveAddress, setSaveAddress] = useState(draft?.saveAddress ?? true);
  const prefilled = useRef(false);

  // The draft's country and state live in the page (they price delivery).
  useEffect(() => {
    if (!draft) return;
    if (draft.country && draft.country !== country) onCountryChange(draft.country);
    if (draft.state) onStateChange(draft.state);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  // Keep what's typed for this tab until the order is placed.
  const draftNow: CheckoutDraft = {
    name: name.value,
    phone: phone.value,
    altPhone,
    email,
    newsletter,
    addressLine: addressLine.value,
    locality: locality.value,
    city: city.value,
    state: state.value,
    pincode: pincode.value,
    country,
    note,
    isGift,
    giftNote,
    selectedAddressId,
    addressEdited,
    updateSaved,
    saveAddress,
  };
  const draftText = JSON.stringify(draftNow);
  useEffect(() => {
    writeCheckoutDraft(JSON.parse(draftText) as CheckoutDraft);
  }, [draftText]);

  const fillAddress = (address: CustomerAddress) => {
    setSelectedAddressId(address._id);
    setAddressEdited(false);
    setEditingSaved(false);
    setUpdateSaved(false);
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
    setAddressEdited(false);
    for (const field of [addressLine, locality, city, state, pincode]) field.set('');
    setAltPhone('');
    onStateChange('');
  };

  // Signed-in customers start with their details and default address filled in.
  useEffect(() => {
    if (!customer || prefilled.current) return;
    prefilled.current = true;
    if (!email) setEmail(customer.email);
    // Coming back to a draft: keep it, unless its saved address is gone.
    if (draft?.addressLine || draft?.selectedAddressId) {
      if (
        draft.selectedAddressId &&
        !customer.addresses.some((item) => item._id === draft.selectedAddressId)
      ) {
        setSelectedAddressId(null);
        setAddressEdited(false);
      }
      return;
    }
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
      emailField.validateNow(),
      addressLine.validateNow(),
      locality.validateNow(),
      city.validateNow(),
      state.validateNow(),
      pincode.validateNow(),
    ];
    if (errors.some(Boolean)) {
      // A saved address with a gap (an old one without a pincode, say):
      // open its fields so the mistake can be seen and fixed.
      if (errors.slice(3).some(Boolean)) setEditingSaved(true);
      // The form reveals the first invalid field (revealErrorsOnSubmit).
      return;
    }
    if (blocked) {
      // The reason is beside the button; for an address problem, show the
      // fields it's about too.
      if (quote?.deliveryError) {
        document
          .getElementById(DELIVERY_ERROR_ID)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setError('');
    const payload = {
      items: cart.orderLines,
      customerName: name.value,
      customerPhone: phone.value,
      customerAltPhone: altPhone.trim() || undefined,
      customerEmail: email.trim(),
      addressLine: addressLine.value,
      locality: locality.value,
      city: city.value,
      state: state.value.trim(),
      pincode: pincode.value.trim(),
      country,
      note: note.trim() || undefined,
      couponCode: quote?.coupon?.code,
      newsletter: newsletterOpen && newsletter && Boolean(email.trim()),
      giftWrap: giftWrap && Boolean(quote?.giftWrap.available),
      giftNote: (isGift && giftNote.trim()) || undefined,
      giftCardCode: quote?.giftCard?.code,
      paymentPlan,
      // What the quote charged for (standard unless express is offered here).
      deliverySpeed: quote?.deliverySpeed ?? 'standard',
    };
    // The same details keep the same key (through a refresh or a lost
    // connection), so a retry can never place a second order.
    const idempotencyKey = checkoutKeyFor('order', payload);
    try {
      const order = await createOrder.mutateAsync({ payload, idempotencyKey });
      clearCheckoutKey('order');

      // Remember a newly typed address, or the changes to a saved one, for
      // next time (best effort — the order is already placed, so a failure
      // here is not worth bothering anyone).
      const typed = {
        name: name.value,
        phone: phone.value,
        altPhone: altPhone.trim(),
        addressLine: addressLine.value,
        locality: locality.value,
        city: city.value,
        state: state.value.trim(),
        pincode: pincode.value.trim(),
        country,
      };
      const saved = customer?.addresses.find((item) => item._id === selectedAddressId);
      if (isSignedIn && saved && addressEdited && updateSaved) {
        updateAddress(saved._id, { ...typed, label: saved.label, isDefault: saved.isDefault })
          .then(setCustomer)
          .catch(() => undefined);
      } else if (
        isSignedIn &&
        !selectedAddressId &&
        saveAddress &&
        (customer?.addresses.length ?? 0) < 10
      ) {
        addAddress({ ...typed, label: '', isDefault: false })
          .then(setCustomer)
          .catch(() => undefined);
      }
      clearCheckoutDraft();
      cart.clear();
      onPlaced(order);
    } catch (requestError) {
      // Used for other details (changed in another tab): the next try gets a new key.
      if (isKeyReused(requestError)) clearCheckoutKey('order');
      setError(getErrorMessage(requestError) || t('order.error'));
    }
  };

  const total = quote?.total ?? null;
  // Why the order can't go yet, said where the customer is looking: beside
  // the (sticky) button, not only up by the address or atop the page.
  const blockReason = !quote
    ? priceCheckFailed
      ? t('checkout.priceCheckFailed')
      : t('cart.checkingPrices')
    : quote.deliveryError
      ? quote.deliveryError
      : !quote.canOrder
        ? t('checkout.cartChanged')
        : '';
  const editAddress = (field: { onChange: (value: string) => void }) => (value: string) => {
    field.onChange(value);
    if (selectedAddressId) setAddressEdited(true);
  };

  // A state or pincode from one country means nothing in another.
  const changeCountry = (next: string) => {
    if (next === country) return;
    if (selectedAddressId) setAddressEdited(true);
    state.set('');
    pincode.set('');
    onStateChange('');
    onCountryChange(next);
  };
  const countries = useCountryOptions(country);

  return (
    <FormCard paper onSubmit={submit}>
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
          <PhoneField
            id="order-phone"
            label={t('order.phone')}
            defaultCountry={country}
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
            // Guests: the email carries their order link, their way back to it.
            hint={isSignedIn ? t('order.emailHint') : t('order.emailHintGuest')}
            value={email}
            onChange={emailField.onChange}
            onBlur={emailField.onBlur}
            error={emailField.error ? t(emailField.error) : undefined}
          />
          {/* Only once there's an email to send it to, rather than a greyed
              box with no reason. Unticked: joining is the customer's choice. */}
          {newsletterOpen && email.trim() && (
            <Toggle
              id="order-newsletter"
              checked={newsletter}
              onChange={setNewsletter}
              label={t('newsletter.checkoutOptIn')}
              className="mt-1"
            />
          )}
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
                      'flex items-start gap-2.5 rounded-lg border bg-card p-3 text-start text-sm transition',
                      selected ? CHOICE_ON : CHOICE_OFF
                    )}
                  >
                    <MapPin
                      aria-hidden="true"
                      className={cn(
                        'mt-0.5 h-4 w-4 shrink-0',
                        selected ? 'text-[color:var(--leaf)]' : 'opacity-50'
                      )}
                    />
                    <span className="min-w-0">
                      <span className="block">
                        {address.label || address.name}
                        {selected && addressEdited && (
                          <span className="ms-2 text-xs text-[color:var(--leaf)]">
                            {t('checkout.addressEdited')}
                          </span>
                        )}
                      </span>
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
                  'flex items-center gap-2.5 rounded-lg border border-dashed p-3 text-start text-sm transition',
                  selectedAddressId === null
                    ? 'border-[color:var(--leaf)] text-[color:var(--leaf)]'
                    : 'border-[var(--button-border)] hover:border-[color:var(--leaf)]'
                )}
              >
                <Plus aria-hidden="true" className="h-4 w-4 shrink-0" />
                {t('checkout.newAddressLabel')}
              </button>
            </div>
          </div>
        )}

        {addressFolded ? (
          // A saved address, shown short: the fields open on Edit.
          <div className="flex items-start justify-between gap-4 rounded-lg border border-border/70 bg-background/50 p-4 text-sm md:col-span-2">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.12em] opacity-60">
                {t('checkout.deliveringTo')}
              </p>
              <p className="mt-1.5">{name.value}</p>
              <p className="opacity-80">
                {[addressLine.value, locality.value, city.value].filter(Boolean).join(', ')}
              </p>
              <p className="opacity-80">
                {regionLine({ state: state.value, pincode: pincode.value, country }, i18n.language)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingSaved(true);
                requestAnimationFrame(() => document.getElementById('order-address-line')?.focus());
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-sm px-2 py-1 text-ember transition hover:bg-ember/[0.07]"
            >
              <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
              {t('checkout.editAddress')}
            </button>
          </div>
        ) : (
          <>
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
          </>
        )}

        {quote?.deliveryError && (
          <p
            id={DELIVERY_ERROR_ID}
            role="alert"
            className="scroll-mt-24 text-sm text-destructive md:col-span-2"
          >
            {quote.deliveryError}
          </p>
        )}
        {/* The address is what took express away, so the note sits here. */}
        {deliverySwitched && <SwitchedNote>{t('checkout.expressSwitched')}</SwitchedNote>}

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
        {isSignedIn && selectedAddressId && addressEdited && (
          <div className="space-y-2 md:col-span-2">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm opacity-80">
              {t('checkout.addressEditedNote')}
              <button
                type="button"
                onClick={() => {
                  const saved = customer?.addresses.find((item) => item._id === selectedAddressId);
                  if (saved) fillAddress(saved);
                }}
                className="underline decoration-border underline-offset-4 transition hover:text-ember hover:decoration-ember"
              >
                {t('checkout.undoAddressChanges')}
              </button>
            </p>
            <Toggle
              id="order-update-address"
              checked={updateSaved}
              onChange={setUpdateSaved}
              label={t('checkout.updateSavedAddress')}
            />
          </div>
        )}
      </FormSection>

      {quote?.express && (
        <FormSection stacked single title={t('checkout.section.delivery')}>
          <fieldset className="space-y-2">
            <legend className="sr-only">{t('checkout.section.delivery')}</legend>
            {(['standard', 'express'] as const).map((speed) => (
              <ChoiceCard
                key={speed}
                name="delivery-speed"
                value={speed}
                checked={deliverySpeed === speed}
                onChange={() => onDeliverySpeedChange(speed)}
              >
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
              </ChoiceCard>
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
                <ChoiceCard
                  key={plan}
                  name="payment-plan"
                  value={plan}
                  checked={paymentPlan === plan}
                  disabled={disabled}
                  onChange={() => onPaymentPlanChange(plan)}
                >
                  {/* Unavailable: the option's name fades, but the reason
                      under it stays readable. */}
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
                </ChoiceCard>
              );
            })}
          </fieldset>
          {paymentSwitched && (
            <SwitchedNote>
              {onlinePayments ? t('checkout.codSwitchedOnline') : t('checkout.codSwitched')}
            </SwitchedNote>
          )}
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
            // Off again: the wrap (and its fee) comes off the order, but the
            // note and wrap choice are kept, so switching back on loses nothing.
            if (!checked) {
              wrapBeforeOff.current = giftWrap;
              onGiftWrapChange(false);
            } else if (wrapBeforeOff.current) {
              onGiftWrapChange(true);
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
              className="tap-target gap-1.5 text-sm text-ember underline-offset-4 hover:underline"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              {t('checkout.addNote')}
            </button>
          )}
        </div>
      </FormSection>

      <FormActions error={error} align="start">
        <div className="flex w-full flex-col items-center gap-3">
          {/* Pressable even when something blocks the order, so the fields still
              get checked and the reason gets shown, not just a grey button.
              Only "still pricing" and "online payment isn't set up" (which
              the line beside it explains) keep it from being pressed. */}
          <Button
            variant="ember"
            loading={createOrder.isPending}
            disabled={!quote || paymentUnavailable}
            size="page"
            className="w-full sm:w-auto sm:min-w-[20rem]"
          >
            {payOnline ? t('order.submitOnline') : t('order.submitCod')}
            {total !== null && <span className="opacity-80">· {formatPrice(total)}</span>}
          </Button>
          {/* The small print, centred under the button. */}
          <div className="flex max-w-md flex-col gap-1 text-xs italic leading-5">
            {blockReason ? (
              <p
                role="alert"
                className={cn(
                  'not-italic',
                  quote || priceCheckFailed ? 'text-destructive' : 'opacity-70'
                )}
              >
                {blockReason}
                {quote && !quote.canOrder && !quote.deliveryError && (
                  <>
                    {' '}
                    <Link to="/cart" className="underline underline-offset-2">
                      {t('checkout.backToCart')}
                    </Link>
                  </>
                )}
              </p>
            ) : (
              <p className="opacity-70">
                {cod
                  ? t('checkout.codExplain')
                  : nothingDue
                    ? t('checkout.giftCardCoversExplain')
                    : paymentUnavailable
                      ? t('checkout.onlineUnavailable')
                      : t('checkout.onlineExplain')}
              </p>
            )}
            {/* What placing the order agrees to, linked. New tabs, so the
              form filled in so far stays put. */}
            <p className="opacity-70">
              <Trans
                i18nKey="checkout.agreeToPolicies"
                components={{
                  terms: <PolicyLink href="/terms" />,
                  refunds: <PolicyLink href="/refund-policy" />,
                }}
              />
            </p>
          </div>
        </div>
      </FormActions>
    </FormCard>
  );
}

const DELIVERY_ERROR_ID = 'order-delivery-error';

/**
 * Checkout details typed in this tab, kept in sessionStorage so stepping
 * back to the cart (to change a quantity) or a reload doesn't empty the
 * form. Gone when the tab closes or the order is placed. Payment, delivery
 * speed and gift wrap are chosen again on the page, as they depend on the
 * fresh price check.
 */
interface CheckoutDraft {
  name: string;
  phone: string;
  altPhone: string;
  email: string;
  newsletter: boolean;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  note: string;
  isGift: boolean;
  giftNote: string;
  selectedAddressId: string | null;
  addressEdited: boolean;
  updateSaved: boolean;
  saveAddress: boolean;
}

/** A policy page, opened beside checkout. Trans fills in the link text. */
function PolicyLink({ href, children }: { href: string; children?: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-2">
      {children}
    </a>
  );
}

/** A choice the page changed by itself, said in words beside it. */
function SwitchedNote({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="mt-2 flex items-start gap-1.5 text-sm text-ember md:col-span-2">
      <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
