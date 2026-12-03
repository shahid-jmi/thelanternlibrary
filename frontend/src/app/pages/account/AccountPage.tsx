import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  ChevronRight,
  Heart,
  KeyRound,
  LogOut,
  MailWarning,
  MapPin,
  Package,
  Pencil,
  Trash2,
  Plus,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import {
  addAddress,
  changeCustomerPassword,
  deleteAddress,
  getMyOrders,
  resendVerification,
  updateAddress,
  updateProfile,
} from '@/app/api/customer';
import {
  INDIAN_STATES,
  type CustomerAddress,
  type CustomerAddressInput,
  type CustomerOrder,
} from '@/app/api/types';
import { customerKeys, useCustomer } from '@/app/auth/CustomerContext';
import { FacebookButton } from '@/app/auth/SocialSignIn';
import { FACEBOOK_APP_ID, startFacebookLogin } from '@/app/auth/facebookLogin';
import { formatPrice } from '@/app/lib/format';
import { cn } from '@/app/lib/cn';
import {
  validateConfirmPassword,
  validatePassword,
  validatePincode,
  validateRequired,
} from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { FieldInput, FieldSelect, FieldTextArea } from '@/app/components/FormField';
import { Badge, Button, ItemThumb, Toggle } from '@/app/components/ui';
import { FormActions, FormCard } from '@/app/components/FormLayout';
import { orderStatusTone } from '@/app/lib/orderStatus';
import { RailDivider, RailItem, SideDrawer, SideRail } from '@/app/components/SideRail';
import { useWishlist } from '@/app/wishlist/WishlistContext';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';

const TABS = ['orders', 'addresses', 'profile', 'security'] as const;
type AccountTab = (typeof TABS)[number];

export default function AccountPage() {
  const { t } = useTranslation();
  const { customer, logout } = useCustomer();
  const { count: wishlistCount } = useWishlist();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as AccountTab | null;
  const tab: AccountTab = tabParam && TABS.includes(tabParam) ? tabParam : 'orders';

  if (!customer) return null;

  const select = (item: AccountTab) => setSearchParams({ tab: item });

  return (
    <PageFrame>
      {/* Small screens: the icon rail runs down the page edge beside the
          content (pulled out of the frame's padding), sticky under the header,
          and stops where the account content ends so it never covers the
          footer. */}
      <div className="-my-10 -ms-4 flex sm:-ms-6 lg:m-0 lg:block">
        <SideRail
          label={t('account.title')}
          expandLabel={t('account.menu')}
          expanded={menuOpen}
          onExpand={() => setMenuOpen(true)}
          className="sticky top-[var(--header-h,4rem)] h-[calc(100dvh-var(--header-h,4rem))] shrink-0 self-start"
          footer={
            <RailItem icon={LogOut} onClick={logout} label={t('account.signOut')} destructive />
          }
        >
          <RailDivider className="bg-ember" />
          <div className="flex flex-col items-center gap-1">
            {TABS.map((item) => (
              <RailItem
                key={item}
                icon={TAB_ICONS[item]}
                label={t(`account.tab.${item}`)}
                onClick={() => select(item)}
                active={tab === item}
                activeClass={RAIL_ACTIVE}
                toneClass={TAB_TONES[item].text}
              />
            ))}
          </div>
          <RailDivider className="bg-border" />
          <RailItem
            icon={Heart}
            to="/wishlist"
            label={t('account.tab.wishlist')}
            toneClass="text-ember"
            dot={wishlistCount > 0 ? 'info' : null}
          />
        </SideRail>
        <SideDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          label={t('account.title')}
          closeLabel={t('account.closeMenu')}
        >
          <AccountSidebarContent tab={tab} onSelect={select} />
        </SideDrawer>

        <div className="min-w-0 flex-1 py-10 ps-4 sm:ps-6 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8 lg:p-0">
          {/* Sidebar (desktop) */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 flex flex-col rounded-sm border border-border bg-card p-3 shadow-[0_1px_2px_rgba(46,26,8,0.05),0_8px_24px_rgba(46,26,8,0.06)]">
              <AccountSidebarContent tab={tab} onSelect={select} />
            </div>
          </aside>

          <div className="min-w-0">
            {/* Who's signed in (mobile / tablet); sections live in the rail. */}
            <div className="mb-6 flex min-w-0 items-center gap-3 lg:hidden">
              <Avatar name={customer.name} />
              <div className="min-w-0">
                <h1 className="text-2xl leading-tight tracking-[0.03em]">{t('account.title')}</h1>
                <p className="truncate text-sm opacity-70">
                  {customer.name} · {customer.email}
                </p>
              </div>
            </div>

            <SectionHeading tab={tab} />

            {!customer.emailVerified && <VerifyBanner />}

            {tab === 'orders' && <OrdersTab />}
            {tab === 'addresses' && <AddressesTab addresses={customer.addresses} />}
            {tab === 'profile' && <ProfileTab />}
            {tab === 'security' && <SecurityTab />}
          </div>
        </div>
      </div>
    </PageFrame>
  );
}

const TAB_ICONS = {
  orders: Package,
  addresses: MapPin,
  profile: UserRound,
  security: ShieldCheck,
};

// The rail's selected section: the same ember tint as the desktop sidebar.
const RAIL_ACTIVE =
  'bg-ember/10 text-ember shadow-[inset_3px_0_0_var(--ember)] rtl:shadow-[inset_-3px_0_0_var(--ember)]';

/**
 * The account sidebar: who's signed in, the sections, the wishlist and Sign
 * Out. Shown beside the page on desktop and in the rail's slide-out panel on
 * small screens.
 */
function AccountSidebarContent({
  tab,
  onSelect,
}: {
  tab: AccountTab;
  onSelect: (tab: AccountTab) => void;
}) {
  const { t } = useTranslation();
  const { customer, logout } = useCustomer();
  const { count: wishlistCount } = useWishlist();
  if (!customer) return null;
  return (
    <>
      <div className="flex items-center gap-3 border-b border-border/70 px-3 pb-4 pt-2">
        <Avatar name={customer.name} />
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.18em] opacity-50">{t('account.title')}</p>
          <p className="mt-0.5 truncate">{customer.name}</p>
          <p className="truncate text-xs opacity-60">{customer.email}</p>
        </div>
      </div>
      <nav aria-label={t('account.title')} className="flex flex-col gap-0.5 pt-3">
        {TABS.map((item) => {
          const Icon = TAB_ICONS[item];
          const active = tab === item;
          return (
            <button
              key={item}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelect(item)}
              className={cn(
                'flex items-center gap-3 rounded-sm px-3 py-2.5 text-start text-sm transition',
                active ? RAIL_ACTIVE : 'hover:bg-secondary'
              )}
            >
              <Icon className={cn('h-4 w-4 shrink-0', !active && TAB_TONES[item].text)} />
              {t(`account.tab.${item}`)}
            </button>
          );
        })}
        <Link
          to="/wishlist"
          className="mt-2 flex items-center gap-3 rounded-sm border-t border-border/70 px-3 pb-2.5 pt-4 text-sm transition hover:bg-secondary"
        >
          <Heart className="h-4 w-4 shrink-0 text-ember" />
          <span className="flex-1">{t('account.tab.wishlist')}</span>
          {wishlistCount > 0 && (
            <span className="min-w-5 rounded-full bg-secondary px-1.5 py-0.5 text-center text-[11px] leading-none">
              {wishlistCount > 99 ? '99+' : wishlistCount}
            </span>
          )}
        </Link>
      </nav>
      <div className="mt-3 border-t border-border pt-3">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-sm text-destructive opacity-80 transition hover:bg-destructive/10 hover:opacity-100"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {t('account.signOut')}
        </button>
      </div>
    </>
  );
}

// One brand colour per section, like the admin sidebar groups.
const TAB_TONES: Record<AccountTab, { text: string; tile: string }> = {
  orders: { text: 'text-ember', tile: 'bg-ember/10 text-ember' },
  addresses: { text: 'text-lake', tile: 'bg-lake/12 text-lake' },
  profile: { text: 'text-accent', tile: 'bg-gold/15 text-accent' },
  security: { text: 'text-[var(--icon-color)]', tile: 'bg-primary/10 text-primary' },
};

function SectionHeading({ tab }: { tab: AccountTab }) {
  const { t } = useTranslation();
  const Icon = TAB_ICONS[tab];
  return (
    <div className="mb-6 flex items-center gap-4">
      <div
        className={cn(
          'flex h-12 w-12 shrink-0 items-center justify-center rounded-md',
          TAB_TONES[tab].tile
        )}
      >
        <Icon className="h-6 w-6" />
      </div>
      <h2 className="text-3xl leading-none tracking-[0.03em]">{t(`account.tab.${tab}`)}</h2>
    </div>
  );
}

/** Initials in an ember disc — a little warmth beside the customer's name. */
function Avatar({ name }: { name: string }) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '?';
  return (
    <span
      aria-hidden="true"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ember text-base tracking-wide text-ember-foreground shadow-[inset_0_0_0_2px_rgba(255,255,255,0.15)]"
    >
      {initials}
    </span>
  );
}

function VerifyBanner() {
  const { t } = useTranslation();
  const resend = useMutation({ mutationFn: resendVerification });
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-sm border border-amber-500/40 bg-amber-500/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
      <span className="flex items-center gap-2">
        <MailWarning className="h-4 w-4 shrink-0" />
        {t('account.verifyBanner')}
      </span>
      {resend.isSuccess ? (
        <span className="opacity-80">{t('account.verificationSent')}</span>
      ) : (
        <Button
          variant="outline"
          size="sm"
          loading={resend.isPending}
          onClick={() => resend.mutate()}
        >
          {t('account.resendVerification')}
        </Button>
      )}
    </div>
  );
}

function OrdersTab() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const ordersQuery = useQuery({
    queryKey: customerKeys.orders(page),
    queryFn: () => getMyOrders(page),
    // Keep the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
  });

  if (ordersQuery.isPending) return <Loader />;
  if (ordersQuery.isError) {
    return <StatusMessage tone="error">{getErrorMessage(ordersQuery.error)}</StatusMessage>;
  }

  const { orders, total, pageSize } = ordersQuery.data;
  if (orders.length === 0) {
    return (
      <StatusMessage>
        {t('account.noOrders')}{' '}
        <Link to="/catalog" className="text-ember">
          {t('cart.browse')}
        </Link>
        {' · '}
        <Link to="/#offer" className="text-ember">
          {t('cart.browseKeepsakes')}
        </Link>
      </StatusMessage>
    );
  }

  return (
    <div>
      <ul className="divide-y divide-border/70 rounded-sm border border-border bg-card shadow-[0_1px_2px_rgba(46,26,8,0.05),0_8px_24px_rgba(46,26,8,0.06)]">
        {orders.map((order) => (
          <li key={order._id}>
            <Link
              to={`/account/orders/${order._id}`}
              className="group flex items-center justify-between gap-4 p-4 transition hover:bg-ember/[0.035]"
            >
              <OrderThumbs items={order.items} />
              <div className="min-w-0 flex-1">
                <p>
                  {order.orderNumber}
                  <span className="ms-2 text-sm opacity-60">
                    {new Date(order.createdAt).toLocaleDateString(undefined, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </p>
                <p className="truncate text-sm opacity-70">
                  {order.items.map((item) => `${item.quantity} × ${item.title}`).join(', ')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3 text-right">
                <div>
                  <p className="tabular-nums">{formatPrice(order.total)}</p>
                  <Badge tone={orderStatusTone(order.status)} className="mt-1.5">
                    {t(`account.orderStatus.${order.status}`)}
                  </Badge>
                </div>
                <ChevronRight className="h-4 w-4 opacity-50 transition group-hover:translate-x-0.5 group-hover:text-ember group-hover:opacity-100 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {total > pageSize && (
        <div className="mt-4 flex justify-end gap-2">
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
      )}
    </div>
  );
}

/** Up to three item covers, overlapped like a small stack of books. */
function OrderThumbs({ items }: { items: CustomerOrder['items'] }) {
  const shown = items.slice(0, 3);
  return (
    <div className="hidden shrink-0 sm:flex" aria-hidden="true">
      {shown.map((item, index) => (
        <ItemThumb
          key={`${item.itemType}-${item.itemId}`}
          src={item.coverImageUrl}
          icon={item.itemType === 'book' ? BookOpen : Package}
          className={cn('h-14 w-10 bg-card shadow-sm', index > 0 && '-ms-4')}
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
  isDefault: false,
};

function AddressesTab({ addresses }: { addresses: CustomerAddress[] }) {
  const { t } = useTranslation();
  const { setCustomer } = useCustomer();
  const [editing, setEditing] = useState<CustomerAddress | 'new' | null>(null);
  const [error, setError] = useState('');
  const remove = useMutation({
    meta: { toast: 'toast.addressRemoved' },
    mutationFn: deleteAddress,
    onSuccess: setCustomer,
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
          <div
            key={address._id}
            className={cn(
              'relative overflow-hidden rounded-sm border bg-card p-5 text-sm shadow-[0_1px_2px_rgba(46,26,8,0.05)] transition hover:shadow-[0_2px_4px_rgba(46,26,8,0.06),0_10px_24px_rgba(46,26,8,0.08)]',
              address.isDefault ? 'border-lake/50' : 'border-border'
            )}
          >
            {address.isDefault && (
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-lake" />
            )}
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lake/12 text-lake">
                <MapPin className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate text-base">
                {address.label || address.name}
              </span>
              {address.isDefault && <Badge tone="success">{t('account.default')}</Badge>}
            </div>
            <p>{address.name}</p>
            <p className="opacity-80">
              {address.addressLine}, {address.locality}, {address.city}, {address.state} -{' '}
              {address.pincode}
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
                loading={remove.isPending && remove.variables === address._id}
                onClick={() => remove.mutate(address._id)}
              >
                <Trash2 className="h-4 w-4" />
                {t('cart.remove')}
              </Button>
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
  const phone = useValidatedField(validateRequired, initial.phone);
  const [altPhone, setAltPhone] = useState(initial.altPhone);
  const addressLine = useValidatedField(validateRequired, initial.addressLine);
  const locality = useValidatedField(validateRequired, initial.locality);
  const city = useValidatedField(validateRequired, initial.city);
  const state = useValidatedField(validateRequired, initial.state);
  const pincode = useValidatedField(validatePincode, initial.pincode);
  const [isDefault, setIsDefault] = useState(initial.isDefault);
  const [error, setError] = useState('');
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
    const fields = [name, phone, addressLine, locality, city, state, pincode];
    if (fields.map((field) => field.validateNow()).some(Boolean)) return;
    save.mutate({
      label: label.trim(),
      name: name.value.trim(),
      phone: phone.value.trim(),
      altPhone: altPhone.trim(),
      addressLine: addressLine.value.trim(),
      locality: locality.value.trim(),
      city: city.value.trim(),
      state: state.value,
      pincode: pincode.value.trim(),
      isDefault,
    });
  };

  return (
    <div className="max-w-2xl">
      <FormCard onSubmit={submit}>
        <div className="p-4 sm:p-6">
          <CardHeading icon={MapPin} tone="addresses">
            {addressId ? t('account.editAddress') : t('account.addAddress')}
          </CardHeading>
          <FieldInput
            id="address-label"
            autoComplete="off"
            label={t('account.addressLabel')}
            hint={t('account.addressLabelHint')}
            value={label}
            onChange={setLabel}
          />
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
            <FieldInput
              id="address-phone"
              type="tel"
              autoComplete="tel"
              label={t('order.phone')}
              value={phone.value}
              onChange={phone.onChange}
              onBlur={phone.onBlur}
              error={phone.error ? t(phone.error) : undefined}
            />
          </div>
          <FieldInput
            id="address-alt-phone"
            type="tel"
            label={t('order.altPhone')}
            value={altPhone}
            onChange={setAltPhone}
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
            <FieldSelect
              id="address-state"
              autoComplete="address-level1"
              label={t('order.state')}
              value={state.value}
              onChange={state.onChange}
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
              id="address-pincode"
              autoComplete="postal-code"
              inputMode="numeric"
              maxLength={6}
              label={t('order.pincode')}
              value={pincode.value}
              onChange={pincode.onChange}
              onBlur={pincode.onBlur}
              error={pincode.error ? t(pincode.error) : undefined}
            />
          </div>
          <Toggle
            id="address-default"
            checked={isDefault}
            onChange={setIsDefault}
            label={t('account.useAsDefault')}
          />
        </div>
        <FormActions error={error}>
          <Button loading={save.isPending}>{t('account.save')}</Button>
          <Button type="button" variant="outline" onClick={onDone}>
            {t('admin.form.cancel')}
          </Button>
        </FormActions>
      </FormCard>
    </div>
  );
}

const PROFILE_CARD =
  'rounded-sm border border-border bg-card p-6 shadow-[0_1px_2px_rgba(46,26,8,0.05),0_8px_24px_rgba(46,26,8,0.06)]';

/** Title row for a card on the account page: tinted icon, then the heading. */
function CardHeading({
  icon: Icon,
  tone,
  children,
}: {
  icon: LucideIcon;
  tone: AccountTab;
  children: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-center gap-3 border-b border-border/60 pb-4">
      <span
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
          TAB_TONES[tone].tile
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <h2 className="text-lg tracking-[0.03em]">{children}</h2>
    </div>
  );
}

/** Who the customer is: name and phone (email shown, not editable). */
function ProfileTab() {
  const { t } = useTranslation();
  const { customer, setCustomer } = useCustomer();
  const name = useValidatedField(validateRequired, customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [profileMessage, setProfileMessage] = useState('');
  const saveProfile = useMutation({
    meta: { toast: 'account.saved' },
    mutationFn: updateProfile,
    onSuccess: setCustomer,
    onError: (requestError) => setProfileMessage(getErrorMessage(requestError)),
  });

  return (
    <form
      noValidate
      onSubmit={revealErrorsOnSubmit((event) => {
        event.preventDefault();
        if (name.validateNow()) return;
        setProfileMessage('');
        saveProfile.mutate({ name: name.value.trim(), phone: phone.trim() });
      })}
      className={cn(PROFILE_CARD, 'max-w-xl')}
    >
      <CardHeading icon={UserRound} tone="profile">
        {t('account.details')}
      </CardHeading>
      <FieldInput
        id="profile-name"
        autoComplete="name"
        label={t('order.name')}
        value={name.value}
        onChange={name.onChange}
        onBlur={name.onBlur}
        error={name.error ? t(name.error) : undefined}
      />
      <FieldInput
        id="profile-phone"
        type="tel"
        autoComplete="tel"
        label={t('order.phone')}
        value={phone}
        onChange={setPhone}
      />
      <div className="mb-5 rounded-sm border border-border/70 bg-background/60 p-3 text-sm">
        <p className="text-xs uppercase tracking-[0.14em] opacity-55">{t('account.email')}</p>
        <p className="mt-1 truncate">{customer?.email}</p>
      </div>
      {profileMessage && <p className="mb-3 text-sm">{profileMessage}</p>}
      <Button loading={saveProfile.isPending}>{t('account.save')}</Button>
    </form>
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
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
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
        <CardHeading icon={KeyRound} tone="security">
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
        {passwordMessage && <p className="mb-3 text-sm">{passwordMessage}</p>}
        <Button loading={changePassword.isPending}>
          {hasPassword ? t('account.changePassword') : t('account.setPassword')}
        </Button>
      </form>

      <section className={PROFILE_CARD}>
        <CardHeading icon={ShieldCheck} tone="security">
          {t('account.signInMethods')}
        </CardHeading>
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
    </div>
  );
}
