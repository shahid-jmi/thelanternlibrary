import { useState, type FormEvent, type ReactNode } from 'react';
import { Bar, OrderListSkeleton } from '@/app/components/Skeletons';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMyNewsletter, setMyNewsletter } from '@/app/api/newsletter';
import { useMyWelcomeOffer, useNewsletterOpen } from '@/app/queries/orders';
import { offerSmallPrint } from '@/app/lib/welcomeOffer';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  ChevronRight,
  MapPin,
  Package,
  PartyPopper,
  Pencil,
  Trash2,
  Plus,
} from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import { toast } from '@/app/lib/toast';
import { formSnapshot, useUnsavedChanges } from '@/app/lib/useUnsavedChanges';
import {
  addAddress,
  changeCustomerPassword,
  deleteAddress,
  deleteMyAccount,
  getMyOrders,
  updateAddress,
  updateProfile,
} from '@/app/api/customer';
import {
  type CustomerAddress,
  type CustomerAddressInput,
  type CustomerOrder,
} from '@/app/api/types';
import { customerKeys, useCustomer } from '@/app/auth/CustomerContext';
import { FacebookButton } from '@/app/auth/SocialSignIn';
import { FACEBOOK_APP_ID, startFacebookLogin } from '@/app/auth/facebookLogin';
import { formatPrice } from '@/app/lib/format';
import { thumbAspect } from '@/app/cart/CartLineParts';
import { cn } from '@/app/lib/cn';
import {
  validateConfirmPassword,
  validatePassword,
  validatePostalCode,
  validateRegion,
  validateRequired,
} from '@/app/lib/validation';
import { HOME_COUNTRY, regionLine, useCountryOptions } from '@/app/lib/countries';
import AddressRegionFields from '@/app/components/AddressRegionFields';
import PhoneField from '@/app/components/PhoneField';
import { validateOptionalPhoneNumber, validatePhoneNumber } from '@/app/lib/phone';
import { useValidatedField } from '@/app/lib/useValidatedField';
import StatusMessage from '@/app/components/StatusMessage';
import RetryMessage from '@/app/components/RetryMessage';
import { FieldInput, FieldTextArea } from '@/app/components/FormField';
import { Badge, Button, ItemThumb, Toggle } from '@/app/components/ui';
import StatusStamp from '@/app/components/StatusStamp';
import AutumnLeaf from '@/app/components/AutumnLeaf';
import { FormActions, FormCard, FormPanel } from '@/app/components/FormLayout';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';
import { Avatar, accountTabOf, type AccountTab } from '@/app/pages/account/AccountLayout';
import LedgerSheet from '@/app/components/LedgerSheet';
import SprigFrame from '@/app/components/SprigFrame';
import Postmark from '@/app/components/Postmark';
import GoldRule from '@/app/components/GoldRule';

/**
 * The account's sections. The rail / sidebar around it (and the tab links in
 * them) come from AccountLayout.
 */
export default function AccountPage() {
  const { t } = useTranslation();
  const { customer } = useCustomer();
  const [searchParams] = useSearchParams();
  const tab = accountTabOf(searchParams.get('tab'));

  if (!customer) return null;

  return (
    <>
      {/* Who's signed in (mobile / tablet); sections live in the rail. */}
      <div className="mb-6 flex min-w-0 items-center gap-3 lg:hidden">
        <Avatar name={customer.name} />
        <div className="min-w-0">
          {/* The section below is the page's heading; this just says whose account. */}
          <p className="text-2xl leading-tight">{t('account.title')}</p>
          <p className="truncate text-sm opacity-70">
            {customer.name} · {customer.email}
          </p>
        </div>
      </div>

      <SectionHeading tab={tab} />

      {tab === 'orders' && <WelcomeOfferNote />}
      {tab === 'orders' && <OrdersTab />}
      {tab === 'addresses' && <AddressesTab addresses={customer.addresses} />}
      {tab === 'profile' && <ProfileTab />}
      {tab === 'security' && <SecurityTab />}
    </>
  );
}

/**
 * The shop's current offer, while this account's next order can have it, so
 * it's easy to find again after the popup was closed. Applied at checkout by
 * itself.
 */
function WelcomeOfferNote() {
  const { t, i18n } = useTranslation();
  const offer = useMyWelcomeOffer(true).data;
  if (!offer?.eligible || !offer.offer) return null;
  const smallPrint = offerSmallPrint(offer.offer, t, i18n.language);
  return (
    <div className="mb-6 flex max-w-xl items-start gap-3 rounded-sm border border-gold/50 bg-gold/10 p-4 text-sm">
      <PartyPopper aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
      <div className="min-w-0">
        <p>
          <span className="font-medium">{offer.offer.description}</span>{' '}
          <span className="opacity-80">{t('welcomeOffer.accountNote')}</span>
        </p>
        {smallPrint && <p className="mt-0.5 text-xs opacity-70">{smallPrint}</p>}
      </div>
    </div>
  );
}

/** The section's title with the site's gold diamond rule under it. */
function SectionHeading({ tab }: { tab: AccountTab }) {
  const { t } = useTranslation();
  return (
    <div className="mb-7">
      <h1 className="text-3xl leading-tight">{t(`account.tab.${tab}`)}</h1>
      <GoldRule align="start" className="mt-3 max-w-xs" />
    </div>
  );
}

function OrdersTab() {
  const { t } = useTranslation();
  // The page is kept in the address, so Back from an order returns to it.
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPage = Number(searchParams.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage > 1 ? requestedPage : 1;
  const setPage = (next: number) =>
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        params.set('tab', 'orders');
        if (next > 1) params.set('page', String(next));
        else params.delete('page');
        return params;
      },
      { preventScrollReset: true }
    );
  const fromList = `/account?tab=orders${page > 1 ? `&page=${page}` : ''}`;
  const ordersQuery = useQuery({
    queryKey: customerKeys.orders(page),
    queryFn: () => getMyOrders(page),
    // Keep the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
  });

  if (ordersQuery.isPending) return <OrderListSkeleton />;
  if (ordersQuery.isError) {
    return (
      <RetryMessage
        message={getErrorMessage(ordersQuery.error)}
        onRetry={() => void ordersQuery.refetch()}
      />
    );
  }

  const { orders, total, pageSize } = ordersQuery.data;
  if (orders.length === 0) {
    return (
      <StatusMessage>
        {t('account.noOrders')}{' '}
        <Link to="/catalog" className="text-ember">
          {t('cart.browse')}
        </Link>{' '}
        <Link to="/keepsakes" className="opacity-75 hover:text-ember hover:opacity-100">
          {t('cart.seeKeepsakes')}
        </Link>
      </StatusMessage>
    );
  }

  return (
    <div>
      {/* The orders, written up like a page of the shop's ledger. */}
      <LedgerSheet>
        {orders.map((order) => (
          <li key={order._id}>
            {/* Phones: a small card — number and status, covers and items,
                then date and total. */}
            <Link
              to={`/account/orders/${order._id}`}
              state={{ from: fromList }}
              className="group block px-1 py-4 transition hover:bg-ember/[0.035] sm:hidden"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate">{order.orderNumber}</p>
                  <p className="text-xs opacity-70">{formatOrderDate(order.createdAt)}</p>
                </div>
                <StatusStamp status={order.status} className="shrink-0" />
              </div>
              <div className="mt-3 flex items-center gap-3">
                <OrderThumbs items={order.items} />
                <p className="line-clamp-2 min-w-0 flex-1 text-sm opacity-70">
                  {order.items.map((item) => `${item.quantity} × ${item.title}`).join(', ')}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-border/60 pt-3">
                <span className="text-xs opacity-70">
                  {t('cart.itemCount', {
                    count: order.items.reduce((sum, item) => sum + item.quantity, 0),
                  })}
                </span>
                <span className="flex items-center gap-1.5 text-ember tabular-nums">
                  {formatPrice(order.total)}
                  <ChevronRight aria-hidden="true" className="h-4 w-4 opacity-65 rtl:rotate-180" />
                </span>
              </div>
            </Link>

            {/* Tablet and up: one row. */}
            <Link
              to={`/account/orders/${order._id}`}
              state={{ from: fromList }}
              className="group hidden items-center justify-between gap-4 px-1 py-4 transition hover:bg-ember/[0.035] sm:flex"
            >
              <OrderThumbs items={order.items} />
              <div className="min-w-0 flex-1">
                <p>
                  {order.orderNumber}
                  <span className="ms-2 text-sm opacity-70">
                    {formatOrderDate(order.createdAt)}
                  </span>
                </p>
                <p className="truncate text-sm opacity-70">
                  {order.items.map((item) => `${item.quantity} × ${item.title}`).join(', ')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3 text-right">
                <div>
                  <p className="tabular-nums">{formatPrice(order.total)}</p>
                  <StatusStamp status={order.status} className="mt-1.5" />
                </div>
                <ChevronRight className="h-4 w-4 opacity-50 transition group-hover:translate-x-0.5 group-hover:text-ember group-hover:opacity-100 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
              </div>
            </Link>
          </li>
        ))}
      </LedgerSheet>
      {total > pageSize && (
        <div className="mt-4 flex items-center justify-between gap-2 sm:justify-end">
          <span className="text-xs opacity-70 sm:me-2">
            {t('account.pageOf', { page, pages: Math.ceil(total / pageSize) })}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              {t('admin.orders.previous')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page * pageSize >= total}
              onClick={() => setPage(page + 1)}
            >
              {t('admin.orders.next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

const formatOrderDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/**
 * Up to three item covers, overlapped like a small stack of books, each in its
 * own shape (2:3 for a book, 4:5 for a keepsake) and standing on one line.
 */
function OrderThumbs({ items }: { items: CustomerOrder['items'] }) {
  const shown = items.slice(0, 3);
  return (
    <div className="flex shrink-0 items-end" aria-hidden="true">
      {shown.map((item, index) => (
        <ItemThumb
          key={`${item.itemType}-${item.itemId}`}
          src={item.coverImageUrl}
          icon={item.itemType === 'book' ? BookOpen : Package}
          className={cn('w-10 bg-card shadow-sm', thumbAspect(item.itemType), index > 0 && '-ms-4')}
        />
      ))}
    </div>
  );
}

const EMPTY_ADDRESS: CustomerAddressInput = {
  label: '',
  name: '',
  phone: '',
  altPhone: '',
  addressLine: '',
  locality: '',
  city: '',
  state: '',
  pincode: '',
  country: HOME_COUNTRY,
  isDefault: false,
};

function AddressesTab({ addresses }: { addresses: CustomerAddress[] }) {
  const { t, i18n } = useTranslation();
  const { setCustomer } = useCustomer();
  const [editing, setEditing] = useState<CustomerAddress | 'new' | null>(null);
  const [error, setError] = useState('');
  // Removing is instant, with Undo in the toast (as for the cart and
  // wishlist): it saves the address again, default flag and all.
  const restore = useMutation({
    meta: { toast: 'toast.addressRestored' },
    mutationFn: (address: CustomerAddress) => {
      const { _id: _removedId, ...input } = address;
      return addAddress(input);
    },
    onSuccess: setCustomer,
    onError: (requestError) => setError(getErrorMessage(requestError)),
  });
  const remove = useMutation({
    mutationFn: (address: CustomerAddress) => deleteAddress(address._id),
    onSuccess: (updated, address) => {
      setCustomer(updated);
      toast(t('toast.addressRemoved'), {
        description: address.label || address.addressLine,
        action: { label: t('toast.undo'), onClick: () => restore.mutate(address) },
      });
    },
    onError: (requestError) => setError(getErrorMessage(requestError)),
  });
  const makeDefault = useMutation({
    meta: { toast: 'toast.defaultAddressSet' },
    mutationFn: (address: CustomerAddress) =>
      updateAddress(address._id, { ...address, isDefault: true }),
    onSuccess: setCustomer,
    onError: (requestError) => setError(getErrorMessage(requestError)),
  });

  if (editing) {
    return (
      <AddressForm
        initial={editing === 'new' ? EMPTY_ADDRESS : editing}
        addressId={editing === 'new' ? null : editing._id}
        onDone={() => setEditing(null)}
      />
    );
  }

  return (
    <div>
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {addresses.length === 0 && <StatusMessage>{t('account.noAddresses')}</StatusMessage>}
      <div className="grid gap-4 md:grid-cols-2">
        {addresses.map((address) => (
          // A parcel label: a dashed line round it, "Deliver to" in small
          // capitals, and the default address franked with a postmark.
          <div
            key={address._id}
            className="relative bg-card p-2 text-sm shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_10px_22px_-8px_rgb(var(--shadow-ink)/calc(0.16*var(--shadow-k)))] transition hover:shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k))),0_14px_28px_-8px_rgb(var(--shadow-ink)/calc(0.22*var(--shadow-k)))]"
          >
            <div className="relative h-full rounded-[2px] border border-dashed border-lake/45 p-4">
              {address.isDefault && (
                <Postmark
                  place={t('account.default')}
                  className="absolute end-3 top-3 h-14 w-14 text-ember/70"
                />
              )}
              <p className="text-xs tracking-caps text-lake [font-variant-caps:all-small-caps]">
                {t('account.deliverToLabel')}
                {address.isDefault && <span className="sr-only"> · {t('account.default')}</span>}
              </p>
              <div className="mb-2 mt-1 flex items-center gap-2 pe-16">
                <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-lake" />
                <span className="min-w-0 flex-1 truncate text-base">
                  {address.label || address.name}
                </span>
              </div>
              <p>{address.name}</p>
              <p className="opacity-80">
                {address.addressLine}, {address.locality}, {address.city},{' '}
                {regionLine(address, i18n.language)}
              </p>
              <p className="opacity-80">{address.phone}</p>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border/60 pt-4">
                <Button variant="outline" size="sm" onClick={() => setEditing(address)}>
                  <Pencil className="h-4 w-4" />
                  {t('account.edit')}
                </Button>
                {!address.isDefault && (
                  <Button
                    variant="outline"
                    size="sm"
                    loading={makeDefault.isPending && makeDefault.variables?._id === address._id}
                    onClick={() => makeDefault.mutate(address)}
                  >
                    {t('account.makeDefault')}
                  </Button>
                )}
                <Button
                  variant="destructive-outline"
                  size="sm"
                  loading={remove.isPending && remove.variables?._id === address._id}
                  onClick={() => remove.mutate(address)}
                >
                  <Trash2 className="h-4 w-4" />
                  {t('cart.remove')}
                </Button>
              </div>
            </div>
          </div>
        ))}
        {addresses.length < 10 && (
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="group flex min-h-40 flex-col items-center justify-center gap-3 rounded-sm border border-dashed border-[var(--button-border)] p-5 text-sm opacity-80 transition hover:border-ember hover:bg-ember/[0.04] hover:text-ember hover:opacity-100"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-current transition group-hover:scale-105">
              <Plus className="h-5 w-5" />
            </span>
            {t('account.addAddress')}
          </button>
        )}
      </div>
    </div>
  );
}

function AddressForm({
  initial,
  addressId,
  onDone,
}: {
  initial: CustomerAddressInput;
  addressId: string | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { setCustomer } = useCustomer();
  const [label, setLabel] = useState(initial.label);
  const name = useValidatedField(validateRequired, initial.name);
  const addressLine = useValidatedField(validateRequired, initial.addressLine);
  const locality = useValidatedField(validateRequired, initial.locality);
  const city = useValidatedField(validateRequired, initial.city);
  const [country, setCountry] = useState(initial.country || HOME_COUNTRY);
  // Numbers with their country code, real for that country, as at checkout.
  const phone = useValidatedField(validatePhoneNumber, initial.phone);
  const altPhone = useValidatedField(validateOptionalPhoneNumber, initial.altPhone);
  const countries = useCountryOptions(country);
  const state = useValidatedField(validateRegion(country), initial.state);
  const pincode = useValidatedField(validatePostalCode(country), initial.pincode);
  const changeCountry = (next: string) => {
    if (next === country) return;
    setCountry(next);
    state.set('');
    pincode.set('');
  };
  const [isDefault, setIsDefault] = useState(initial.isDefault);
  const [error, setError] = useState('');
  // Same order on both sides; a blank country starts as the home country.
  const leaveGuard = useUnsavedChanges(
    formSnapshot([
      label,
      name.value,
      phone.value,
      altPhone.value,
      addressLine.value,
      locality.value,
      city.value,
      state.value,
      pincode.value,
      country,
      isDefault,
    ]) !==
      formSnapshot([
        initial.label,
        initial.name,
        initial.phone,
        initial.altPhone,
        initial.addressLine,
        initial.locality,
        initial.city,
        initial.state,
        initial.pincode,
        initial.country || HOME_COUNTRY,
        initial.isDefault,
      ])
  );
  const save = useMutation({
    meta: { toast: addressId ? 'toast.addressUpdated' : 'toast.addressAdded' },
    mutationFn: (payload: CustomerAddressInput) =>
      addressId ? updateAddress(addressId, payload) : addAddress(payload),
    onSuccess: (customer) => {
      setCustomer(customer);
      onDone();
    },
    onError: (requestError) => setError(getErrorMessage(requestError)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const fields = [name, phone, altPhone, addressLine, locality, city, state, pincode];
    if (fields.map((field) => field.validateNow()).some(Boolean)) return;
    save.mutate({
      label: label.trim(),
      name: name.value.trim(),
      phone: phone.value.trim(),
      altPhone: altPhone.value.trim(),
      addressLine: addressLine.value.trim(),
      locality: locality.value.trim(),
      city: city.value.trim(),
      state: state.value.trim(),
      pincode: pincode.value.trim(),
      country,
      isDefault,
    });
  };

  return (
    <div className="max-w-2xl">
      <FormCard paper onSubmit={submit}>
        <FormPanel>
          <CardHeading>
            {addressId ? t('account.editAddress') : t('account.addAddress')}
          </CardHeading>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <FieldInput
              id="address-name"
              autoComplete="name"
              label={t('order.name')}
              value={name.value}
              onChange={name.onChange}
              onBlur={name.onBlur}
              error={name.error ? t(name.error) : undefined}
            />
            <PhoneField
              id="address-phone"
              label={t('order.phone')}
              defaultCountry={country}
              value={phone.value}
              onChange={phone.onChange}
              onBlur={phone.onBlur}
              error={phone.error ? t(phone.error) : undefined}
            />
          </div>
          <PhoneField
            id="address-alt-phone"
            label={t('order.altPhone')}
            defaultCountry={country}
            value={altPhone.value}
            onChange={altPhone.onChange}
            onBlur={altPhone.onBlur}
            error={altPhone.error ? t(altPhone.error) : undefined}
          />
          <FieldTextArea
            id="address-line"
            autoComplete="street-address"
            label={t('order.addressLine')}
            hint={t('order.addressLineHint')}
            value={addressLine.value}
            onChange={addressLine.onChange}
            onBlur={addressLine.onBlur}
            error={addressLine.error ? t(addressLine.error) : undefined}
          />
          <div className="grid gap-x-4 sm:grid-cols-2">
            <FieldInput
              id="address-locality"
              autoComplete="address-level3"
              label={t('order.locality')}
              value={locality.value}
              onChange={locality.onChange}
              onBlur={locality.onBlur}
              error={locality.error ? t(locality.error) : undefined}
            />
            <FieldInput
              id="address-city"
              autoComplete="address-level2"
              label={t('order.city')}
              value={city.value}
              onChange={city.onChange}
              onBlur={city.onBlur}
              error={city.error ? t(city.error) : undefined}
            />
            <AddressRegionFields
              idPrefix="address"
              countries={countries}
              country={country}
              onCountryChange={changeCountry}
              state={{
                value: state.value,
                onBlur: state.onBlur,
                error: state.error ? t(state.error) : undefined,
              }}
              onStateChange={state.onChange}
              pincode={{
                value: pincode.value,
                onBlur: pincode.onBlur,
                error: pincode.error ? t(pincode.error) : undefined,
              }}
              onPincodeChange={pincode.onChange}
            />
          </div>
          <FieldInput
            id="address-label"
            autoComplete="off"
            label={t('account.addressLabel')}
            hint={t('account.addressLabelHint')}
            value={label}
            onChange={setLabel}
          />
          <Toggle
            id="address-default"
            checked={isDefault}
            onChange={setIsDefault}
            label={t('account.useAsDefault')}
          />
        </FormPanel>
        <FormActions error={error} dirty={leaveGuard.dirty}>
          <div className="flex w-full flex-wrap justify-center gap-3">
            <Button variant="ember" size="page" loading={save.isPending}>
              {t('account.save')}
            </Button>
            <Button
              type="button"
              variant="ember-outline"
              size="page"
              onClick={() => leaveGuard.confirmLeave(onDone)}
            >
              {t('admin.form.cancel')}
            </Button>
          </div>
        </FormActions>
      </FormCard>
      {leaveGuard.dialog}
    </div>
  );
}

// The profile and security cards: the shop's framed paper (the sprig frame
// is drawn by CardHeading's `framed`), numbered across the tab I, II, III.
const PROFILE_CARD =
  'order-section relative bg-card px-7 pb-8 pt-9 shadow-[0_1px_2px_rgb(var(--shadow-ink)/calc(0.06*var(--shadow-k))),0_14px_32px_-10px_rgb(var(--shadow-ink)/calc(0.18*var(--shadow-k)))] sm:px-9';

/**
 * Title row for a card on the account page: a leaf (the address form), or
 * for the profile and security cards (`framed`) their number and the sprig
 * frame round the card.
 */
function CardHeading({ children, framed = false }: { children: ReactNode; framed?: boolean }) {
  if (framed) {
    return (
      <>
        <SprigFrame small className="inset-2" />
        <div className="relative mb-5 border-b border-border/60 pb-4">
          <p
            aria-hidden="true"
            className="order-numeral text-sm text-accent tracking-caps [font-variant-caps:all-small-caps]"
          />
          <h2 className="text-xl">{children}</h2>
        </div>
      </>
    );
  }
  return (
    <div className="mb-5 flex items-center gap-3 border-b border-border/60 pb-4">
      <AutumnLeaf className="h-7 w-7 -rotate-[18deg]" />
      <h2 className="text-lg">{children}</h2>
    </div>
  );
}

/** Who the customer is: name and phone (email shown, not editable). */
function ProfileTab() {
  const { t } = useTranslation();
  const { customer, setCustomer } = useCustomer();
  const name = useValidatedField(validateRequired, customer?.name ?? '');
  // Optional; with its country code, real for that country.
  const phone = useValidatedField(validateOptionalPhoneNumber, customer?.phone ?? '');
  const [profileMessage, setProfileMessage] = useState('');
  const saveProfile = useMutation({
    meta: { toast: 'account.saved' },
    mutationFn: updateProfile,
    onSuccess: setCustomer,
    onError: (requestError) => setProfileMessage(getErrorMessage(requestError)),
  });

  return (
    <div className="order-sheet space-y-6">
      <form
        noValidate
        onSubmit={revealErrorsOnSubmit((event) => {
          event.preventDefault();
          const errors = [name.validateNow(), phone.validateNow()];
          if (errors.some(Boolean)) return;
          setProfileMessage('');
          saveProfile.mutate({ name: name.value.trim(), phone: phone.value.trim() });
        })}
        className={cn(PROFILE_CARD, 'max-w-xl')}
      >
        <CardHeading framed>{t('account.details')}</CardHeading>
        <FieldInput
          id="profile-name"
          autoComplete="name"
          label={t('order.name')}
          value={name.value}
          onChange={name.onChange}
          onBlur={name.onBlur}
          error={name.error ? t(name.error) : undefined}
        />
        <PhoneField
          id="profile-phone"
          label={t('account.phoneOptional')}
          value={phone.value}
          onChange={phone.onChange}
          onBlur={phone.onBlur}
          error={phone.error ? t(phone.error) : undefined}
        />
        <div className="mb-5 rounded-sm border border-border/70 bg-background/60 p-3 text-sm">
          <p className="text-sm opacity-70">{t('account.email')}</p>
          <p className="mt-1 truncate">{customer?.email}</p>
        </div>
        {profileMessage && <StatusMessage tone="error">{profileMessage}</StatusMessage>}
        <Button variant="ember" loading={saveProfile.isPending}>
          {t('account.save')}
        </Button>
      </form>
      <EmailsCard />
    </div>
  );
}

/**
 * The emails the customer gets: the newsletter and cart reminders. Each
 * switch saves the moment it's flipped (with a "Saved" toast), moving at
 * once and holding still while the change is on its way; a failed save puts
 * it back and says why.
 */
function EmailsCard() {
  const { t } = useTranslation();
  const { customer, setCustomer } = useCustomer();
  const queryClient = useQueryClient();
  const subscription = useQuery({ queryKey: ['customer', 'newsletter'], queryFn: getMyNewsletter });
  const newsletter = useMutation({
    meta: { toast: 'account.saved' },
    mutationFn: setMyNewsletter,
    onSuccess: (data) => queryClient.setQueryData(['customer', 'newsletter'], data),
  });
  const reminders = useMutation({
    meta: { toast: 'account.saved' },
    // The profile endpoint takes the whole profile: send what's saved, so a
    // half-edited name above isn't saved along with the switch.
    mutationFn: (cartReminders: boolean) =>
      updateProfile({
        name: customer?.name ?? '',
        phone: customer?.phone ?? '',
        cartReminders,
      }),
    onSuccess: setCustomer,
  });

  // While a change is saving, show where it's going.
  const subscribed = newsletter.isPending
    ? Boolean(newsletter.variables)
    : Boolean(subscription.data?.subscribed);
  const remindersOn = reminders.isPending
    ? Boolean(reminders.variables)
    : (customer?.cartReminders ?? true);
  const failed = newsletter.error ?? reminders.error;
  // Offered while the shop has the newsletter on; while it's off, shown only
  // to someone already on the list, so they can still leave.
  const showNewsletter = useNewsletterOpen() || Boolean(subscription.data?.subscribed);

  return (
    <div className={cn(PROFILE_CARD, 'max-w-xl')}>
      <CardHeading framed>{t('account.emailsHeading')}</CardHeading>
      {subscription.isPending ? (
        <div role="status" className="space-y-4">
          <span className="sr-only">{t('common.loading')}</span>
          <Bar className="h-6 w-3/4" />
          <Bar className="h-6 w-2/3" />
        </div>
      ) : (
        <>
          {showNewsletter && (
            <Toggle
              id="profile-newsletter"
              checked={subscribed}
              disabled={newsletter.isPending}
              onChange={(value) => newsletter.mutate(value)}
              label={t('newsletter.accountToggle')}
              description={t('newsletter.pitch')}
            />
          )}
          <Toggle
            id="profile-cart-reminders"
            checked={remindersOn}
            disabled={reminders.isPending}
            onChange={(value) => reminders.mutate(value)}
            label={t('account.cartReminders')}
            description={t('account.cartRemindersHint')}
          />
          {failed && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {getErrorMessage(failed)}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/**
 * How the customer signs in: their password (change it, or set a first one
 * for a Google-only account) and the Google/Facebook accounts linked to it.
 */
function SecurityTab() {
  const { t } = useTranslation();
  const { customer, applySession } = useCustomer();

  // Google-only accounts have no password yet; they set a first one.
  const hasPassword = customer?.hasPassword ?? true;
  const currentPassword = useValidatedField(validateRequired);
  const newPassword = useValidatedField(validatePassword);
  const confirmPassword = useValidatedField(validateConfirmPassword(newPassword.value));
  const [passwordMessage, setPasswordMessage] = useState('');
  const changePassword = useMutation({
    meta: { toast: 'account.passwordChanged' },
    mutationFn: () =>
      changeCustomerPassword(hasPassword ? currentPassword.value : undefined, newPassword.value),
    onSuccess: (session) => {
      applySession(session);
      currentPassword.set('');
      newPassword.set('');
      confirmPassword.set('');
    },
    onError: (requestError) => setPasswordMessage(getErrorMessage(requestError)),
  });

  const methods: { key: string; label: string; linked: boolean; action?: ReactNode }[] = [
    { key: 'password', label: t('account.methodPassword'), linked: hasPassword },
    { key: 'google', label: 'Google', linked: Boolean(customer?.googleLinked) },
    {
      key: 'facebook',
      label: 'Facebook',
      linked: Boolean(customer?.facebookLinked),
      action:
        FACEBOOK_APP_ID && customer && !customer.facebookLinked ? (
          <div className="mt-3 max-w-xs">
            <p className="mb-2 text-xs opacity-70">{t('account.connectFacebookHint')}</p>
            <FacebookButton
              label={t('account.connectFacebook')}
              onClick={() => startFacebookLogin('connect', '/account?tab=security')}
            />
          </div>
        ) : undefined,
    },
  ];

  return (
    <div className="order-sheet grid gap-6 lg:grid-cols-2 lg:items-start">
      <form
        noValidate
        onSubmit={revealErrorsOnSubmit((event) => {
          event.preventDefault();
          const errors = [
            hasPassword ? currentPassword.validateNow() : undefined,
            newPassword.validateNow(),
            confirmPassword.validateNow(),
          ];
          if (errors.some(Boolean)) return;
          setPasswordMessage('');
          changePassword.mutate();
        })}
        className={PROFILE_CARD}
      >
        <CardHeading framed>
          {hasPassword ? t('account.changePassword') : t('account.setPassword')}
        </CardHeading>
        {!hasPassword && (
          <p className="-mt-2 mb-4 text-sm opacity-70">{t('account.googleOnlyHint')}</p>
        )}
        {hasPassword && (
          <FieldInput
            id="security-current-password"
            type="password"
            autoComplete="current-password"
            label={t('account.currentPassword')}
            value={currentPassword.value}
            onChange={currentPassword.onChange}
            onBlur={currentPassword.onBlur}
            error={currentPassword.error ? t(currentPassword.error) : undefined}
          />
        )}
        {hasPassword && (
          <Link
            to="/account/forgot-password"
            className="-mt-2 mb-4 inline-block text-sm text-ember hover:opacity-80"
          >
            {t('account.forgotPassword')}
          </Link>
        )}
        <FieldInput
          id="security-new-password"
          type="password"
          autoComplete="new-password"
          label={t('account.newPassword')}
          hint={t('account.passwordHint')}
          value={newPassword.value}
          onChange={newPassword.onChange}
          onBlur={newPassword.onBlur}
          error={newPassword.error ? t(newPassword.error) : undefined}
        />
        <FieldInput
          id="security-confirm-password"
          type="password"
          autoComplete="new-password"
          label={t('account.confirmPassword')}
          value={confirmPassword.value}
          onChange={confirmPassword.onChange}
          onBlur={confirmPassword.onBlur}
          error={confirmPassword.error ? t(confirmPassword.error) : undefined}
        />
        {passwordMessage && <StatusMessage tone="error">{passwordMessage}</StatusMessage>}
        <Button variant="ember" loading={changePassword.isPending}>
          {hasPassword ? t('account.changePassword') : t('account.setPassword')}
        </Button>
      </form>

      <section className={PROFILE_CARD}>
        <CardHeading framed>{t('account.signInMethods')}</CardHeading>
        <p className="-mt-2 mb-4 text-sm opacity-70">{t('account.signInMethodsHint')}</p>
        <ul className="divide-y divide-border/70 rounded-sm border border-border/70">
          {methods.map((method) => (
            <li key={method.key} className="px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm">{method.label}</span>
                <Badge tone={method.linked ? 'success' : 'muted'}>
                  {method.linked ? t('account.methodOn') : t('account.methodOff')}
                </Badge>
              </div>
              {method.action}
            </li>
          ))}
        </ul>
      </section>

      <DeleteAccountCard />
    </div>
  );
}

/**
 * Deleting the account, from the account itself (app stores require it). The
 * customer proves it's them again: the password, or for a Google / Facebook
 * account with none, the email typed out. Orders in progress hold it back.
 */
function DeleteAccountCard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { customer, logout } = useCustomer();
  const hasPassword = customer?.hasPassword ?? true;
  const [open, setOpen] = useState(false);
  const confirm = useValidatedField(validateRequired);
  const [deleteReviews, setDeleteReviews] = useState(true);
  const [error, setError] = useState('');
  const remove = useMutation({
    mutationFn: () =>
      deleteMyAccount({
        ...(hasPassword ? { password: confirm.value } : { confirmEmail: confirm.value }),
        deleteReviews,
      }),
    onSuccess: () => {
      navigate('/', { replace: true });
      logout();
      toast.success(t('account.deleted'));
    },
    onError: (requestError) => setError(getErrorMessage(requestError)),
  });

  return (
    <section className={cn(PROFILE_CARD, 'lg:col-span-2')}>
      <CardHeading framed>{t('account.deleteTitle')}</CardHeading>
      <p className="-mt-2 text-sm leading-6 opacity-80">{t('account.deleteIntro')}</p>
      {!open ? (
        <Button
          type="button"
          variant="destructive-outline"
          className="mt-5"
          onClick={() => setOpen(true)}
        >
          {t('account.deleteStart')}
        </Button>
      ) : (
        <form
          noValidate
          className="mt-5 max-w-md"
          onSubmit={revealErrorsOnSubmit((event) => {
            event.preventDefault();
            if (confirm.validateNow()) return;
            setError('');
            remove.mutate();
          })}
        >
          <FieldInput
            id="delete-confirm"
            type={hasPassword ? 'password' : 'email'}
            autoComplete={hasPassword ? 'current-password' : 'off'}
            label={hasPassword ? t('account.deletePassword') : t('account.deleteTypeEmail')}
            hint={hasPassword ? undefined : customer?.email}
            value={confirm.value}
            onChange={confirm.onChange}
            onBlur={confirm.onBlur}
            error={confirm.error ? t(confirm.error) : undefined}
          />
          <Toggle
            id="delete-reviews"
            checked={deleteReviews}
            onChange={setDeleteReviews}
            label={t('account.deleteReviews')}
            description={t('account.deleteReviewsHint')}
          />
          {error && <StatusMessage tone="error">{error}</StatusMessage>}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="destructive-outline" loading={remove.isPending}>
              {t('account.deleteConfirm')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setOpen(false);
                confirm.set('');
                setError('');
              }}
            >
              {t('account.deleteCancel')}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
