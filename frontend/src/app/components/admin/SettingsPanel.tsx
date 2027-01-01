import { useState, type FormEvent } from 'react';
import {
  Banknote,
  Boxes,
  Check,
  ChevronDown,
  Gift,
  Globe,
  Mail,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  ShoppingCart,
  Star,
  Store,
  Ticket,
  Truck,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/app/api/client';
import {
  INDIAN_STATES,
  SHIPPING_CLASSES,
  type DeliveryRegionSettings,
  type ExpressOption,
  type InternationalSettings,
  SHIPPING_ZONES,
  type ShippingZone,
  type ZoneSettings,
  type StoreSettings,
} from '@/app/api/types';
import { useAuth } from '@/app/auth/AuthContext';
import StatusMessage from '@/app/components/StatusMessage';
import { FieldInput } from '@/app/components/FormField';
import PhoneField from '@/app/components/PhoneField';
import { validateOptionalPhoneNumber } from '@/app/lib/phone';
import { Button } from '@/app/components/ui';
import { FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import { formSnapshot, useUnsavedChanges } from '@/app/lib/useUnsavedChanges';
import { scrollToStart } from '@/app/lib/scroll';
import Toggle from '@/app/components/ui/Toggle';
import { countryName, ZONE_COUNTRIES } from '@/app/lib/countries';
import RetryMessage from '@/app/components/RetryMessage';
import { BlockSkeleton } from '@/app/components/Skeletons';

const settingsKey = ['admin', 'settings'] as const;

async function getSettings(): Promise<StoreSettings> {
  const { data } = await api.get<StoreSettings>('/admin/settings');
  return data;
}

async function saveSettings(settings: StoreSettings): Promise<StoreSettings> {
  const { data } = await api.put<StoreSettings>('/admin/settings', settings);
  return data;
}

export default function SettingsPanel() {
  const settingsQuery = useQuery({ queryKey: settingsKey, queryFn: getSettings });

  if (settingsQuery.isPending) return <BlockSkeleton rows={6} />;
  if (settingsQuery.isError) {
    return (
      <RetryMessage
        message={getErrorMessage(settingsQuery.error)}
        onRetry={() => void settingsQuery.refetch()}
        retrying={settingsQuery.isFetching}
      />
    );
  }
  // Re-mount the form whenever fresh settings arrive.
  return <SettingsForm key={JSON.stringify(settingsQuery.data)} initial={settingsQuery.data} />;
}

// In page order, for the jump bar. Each id is its section's id after "settings-".
const SECTIONS: [id: string, icon: LucideIcon, titleKey: string][] = [
  ['store', Store, 'admin.settings.storeDetails'],
  ['delivery', Truck, 'admin.settings.delivery'],
  ['local', MapPin, 'admin.settings.region.local'],
  ['domestic', MapIcon, 'admin.settings.region.domestic'],
  ['international', Globe, 'admin.settings.international.title'],
  ['express', Zap, 'admin.settings.express.title'],
  ['stock', Boxes, 'admin.dashboard.tab.stock'],
  ['cod', Banknote, 'admin.settings.cod.title'],
  ['returns', RotateCcw, 'admin.settings.returns.title'],
  ['gift-wrap', Gift, 'admin.settings.giftWrap.title'],
  ['gift-cards', Ticket, 'admin.settings.giftCards.title'],
  ['newsletter', Mail, 'admin.settings.newsletter.title'],
  ['cart-reminders', ShoppingCart, 'admin.settings.cartReminders.title'],
  ['reviews', Star, 'admin.settings.reviews.title'],
];

/**
 * The settings page is long, so its sections are listed in a bar that stays
 * under the header; a tap scrolls to one.
 */
function JumpBar() {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('admin.settings.jump')}
      className="no-scrollbar sticky top-[calc(var(--header-h,4rem)+0.5rem)] z-20 mb-5 flex gap-1 overflow-x-auto lg:flex-wrap rounded-lg border border-border bg-popover p-1.5 shadow-[0_10px_24px_-12px_rgb(var(--shadow-ink)/calc(0.35*var(--shadow-k)))]"
    >
      {SECTIONS.map(([id, Icon, titleKey]) => (
        <button
          key={id}
          type="button"
          onClick={() => scrollToStart(document.getElementById(`settings-${id}`))}
          className="flex shrink-0 items-center gap-2 rounded-sm px-3 py-2 text-[13px] transition hover:bg-ember/10 hover:text-ember"
        >
          <Icon className="h-4 w-4 text-ember" aria-hidden="true" />
          {t(titleKey)}
        </button>
      ))}
    </nav>
  );
}

// Number inputs are edited as strings so a half-typed value doesn't jump.
type Draft = {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  storeEmail: string;
  notificationEmail: string;
  businessName: string;
  grievanceOfficer: string;
  // A date (YYYY-MM-DD, India time), or '' when not away.
  awayUntil: string;
  localStates: string[];
  local: RegionDraft;
  domestic: RegionDraft;
  freeDeliveryThreshold: string;
  processingTime: string;
  express: { local: ExpressDraft; domestic: ExpressDraft };
  internationalEnabled: boolean;
  zones: Record<ShippingZone, ZoneDraft>;
  blockedCountries: string[];
  defaultLowStockThreshold: string;
  codEnabled: boolean;
  codFee: string;
  codMaxOrderTotal: string;
  codLocalOnly: boolean;
  cartRemindersEnabled: boolean;
  cartReminderDelayHours: string;
  reviewsRequireApproval: boolean;
  giftWrapEnabled: boolean;
  giftCardsSellOnline: boolean;
  newsletterEnabled: boolean;
  giftCardMin: string;
  giftCardMax: string;
  giftWrapFee: string;
  returnsEnabled: boolean;
  returnsChangeOfMind: boolean;
  returnWindowDays: string;
};

type RegionDraft = {
  light: string;
  standard: string;
  heavy: string;
  itemsIncluded: string;
  extraItemCharge: string;
  estimate: string;
};

type ZoneDraft = RegionDraft & { enabled: boolean; freeDeliveryThreshold: string };

const toZoneDraft = (zone: ZoneSettings): ZoneDraft => ({
  ...toRegionDraft(zone),
  enabled: zone.enabled,
  freeDeliveryThreshold:
    zone.freeDeliveryThreshold === null ? '' : String(zone.freeDeliveryThreshold),
});

const toZone = (draft: ZoneDraft): ZoneSettings => ({
  ...toRegion(draft),
  enabled: draft.enabled,
  freeDeliveryThreshold: draft.freeDeliveryThreshold.trim()
    ? Number(draft.freeDeliveryThreshold)
    : null,
});

const mapZones = <T, U>(zones: Record<ShippingZone, T>, map: (zone: T) => U) =>
  Object.fromEntries(SHIPPING_ZONES.map((key) => [key, map(zones[key])])) as Record<
    ShippingZone,
    U
  >;

const RATE_KEYS = ['light', 'standard', 'heavy', 'itemsIncluded', 'extraItemCharge'] as const;

type ExpressDraft = { enabled: boolean; surcharge: string; estimate: string };

const toExpressDraft = (option: ExpressOption): ExpressDraft => ({
  enabled: option.enabled,
  surcharge: String(option.surcharge),
  estimate: option.estimate,
});

const toExpress = (draft: ExpressDraft): ExpressOption => ({
  enabled: draft.enabled,
  surcharge: Number(draft.surcharge),
  estimate: draft.estimate.trim(),
});

const toRegionDraft = (region: DeliveryRegionSettings): RegionDraft => ({
  light: String(region.rates.light),
  standard: String(region.rates.standard),
  heavy: String(region.rates.heavy),
  itemsIncluded: String(region.itemsIncluded),
  extraItemCharge: String(region.extraItemCharge),
  estimate: region.estimate,
});

// An ISO time as the date it falls on in India (YYYY-MM-DD), for a date input.
const indiaDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

const toDraft = (settings: StoreSettings): Draft => ({
  storeName: settings.store.name,
  storeAddress: settings.store.address,
  storePhone: settings.store.phone,
  storeEmail: settings.store.email ?? '',
  notificationEmail: settings.notificationEmail ?? '',
  businessName: settings.legal.businessName,
  grievanceOfficer: settings.legal.grievanceOfficer,
  awayUntil: settings.awayUntil ? indiaDate(settings.awayUntil) : '',
  localStates: settings.delivery.localStates,
  local: toRegionDraft(settings.delivery.local),
  domestic: toRegionDraft(settings.delivery.domestic),
  freeDeliveryThreshold:
    settings.delivery.freeDeliveryThreshold === null
      ? ''
      : String(settings.delivery.freeDeliveryThreshold),
  processingTime: settings.delivery.processingTime,
  express: {
    local: toExpressDraft(settings.delivery.express.local),
    domestic: toExpressDraft(settings.delivery.express.domestic),
  },
  internationalEnabled: settings.international.enabled,
  zones: mapZones(settings.international.zones, toZoneDraft),
  blockedCountries: settings.international.blockedCountries,
  defaultLowStockThreshold: String(settings.inventory.defaultLowStockThreshold),
  codEnabled: settings.cod.enabled,
  codFee: String(settings.cod.fee),
  codMaxOrderTotal: settings.cod.maxOrderTotal === null ? '' : String(settings.cod.maxOrderTotal),
  codLocalOnly: settings.cod.localOnly,
  cartRemindersEnabled: settings.cartReminders.enabled,
  cartReminderDelayHours: String(settings.cartReminders.delayHours),
  reviewsRequireApproval: settings.reviews.requireApproval,
  giftWrapEnabled: settings.giftWrap.enabled,
  giftCardsSellOnline: settings.giftCards.sellOnline,
  // Missing from an older server: off, as it is there.
  newsletterEnabled: settings.newsletter?.enabled ?? false,
  giftCardMin: String(settings.giftCards.minAmount),
  giftCardMax: String(settings.giftCards.maxAmount),
  giftWrapFee: String(settings.giftWrap.fee),
  returnsEnabled: settings.returns.enabled,
  returnsChangeOfMind: settings.returns.changeOfMind,
  returnWindowDays: String(settings.returns.windowDays),
});

// ₹100–₹50,000, the most can't be below the least.
const giftCardRangeError = (draft: { giftCardMin: string; giftCardMax: string }) => {
  const min = Number(draft.giftCardMin);
  const max = Number(draft.giftCardMax);
  if (!isWhole(draft.giftCardMin, 100) || min > 50000) return 'min';
  if (!isWhole(draft.giftCardMax, 100) || max > 50000 || max < min) return 'max';
  return null;
};

const returnWindowValid = (value: string) => isWhole(value, 1) && Number(value) <= 60;

const isWhole = (value: string, min = 0) => /^\d+$/.test(value.trim()) && Number(value) >= min;

const toRegion = (draft: RegionDraft): DeliveryRegionSettings => ({
  rates: {
    light: Number(draft.light),
    standard: Number(draft.standard),
    heavy: Number(draft.heavy),
  },
  itemsIncluded: Number(draft.itemsIncluded),
  extraItemCharge: Number(draft.extraItemCharge),
  estimate: draft.estimate.trim(),
});

function SettingsForm({ initial }: { initial: StoreSettings }) {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));
  const [showErrors, setShowErrors] = useState(false);
  const [message, setMessage] = useState('');
  // What was last loaded or saved, to warn before leaving with edits.
  const [savedSnapshot, setSavedSnapshot] = useState(() => formSnapshot(toDraft(initial)));
  const leaveGuard = useUnsavedChanges(isSuperAdmin && formSnapshot(draft) !== savedSnapshot);
  const save = useMutation({
    meta: { toast: 'admin.settings.saved' },
    mutationFn: saveSettings,
    onSuccess: (saved) => {
      setSavedSnapshot(formSnapshot(draft));
      queryClient.setQueryData(settingsKey, saved);
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
    onError: (error) => setMessage(getErrorMessage(error)),
  });

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const updateRegion = (region: 'local' | 'domestic', key: keyof RegionDraft, value: string) =>
    setDraft((current) => ({ ...current, [region]: { ...current[region], [key]: value } }));

  const updateExpress = <K extends keyof ExpressDraft>(
    region: 'local' | 'domestic',
    key: K,
    value: ExpressDraft[K]
  ) =>
    setDraft((current) => ({
      ...current,
      express: { ...current.express, [region]: { ...current.express[region], [key]: value } },
    }));

  const updateZone = <K extends keyof ZoneDraft>(zone: ShippingZone, key: K, value: ZoneDraft[K]) =>
    setDraft((current) => ({
      ...current,
      zones: { ...current.zones, [zone]: { ...current.zones[zone], [key]: value } },
    }));
  const toggleBlocked = (code: string, delivered: boolean) =>
    update(
      'blockedCountries',
      delivered
        ? draft.blockedCountries.filter((item) => item !== code)
        : [...draft.blockedCountries, code]
    );

  const regionError = (region: RegionDraft, key: keyof RegionDraft) => {
    if (!showErrors || key === 'estimate') return undefined;
    return isWhole(region[key], key === 'itemsIncluded' ? 1 : 0)
      ? undefined
      : t('validation.wholeNumber');
  };

  const invalid =
    !draft.storeName.trim() ||
    validateOptionalPhoneNumber(draft.storePhone) !== undefined ||
    !isWhole(draft.defaultLowStockThreshold) ||
    !isWhole(draft.codFee) ||
    !isWhole(draft.giftWrapFee) ||
    !returnWindowValid(draft.returnWindowDays) ||
    giftCardRangeError(draft) !== null ||
    (draft.codMaxOrderTotal.trim() !== '' && !isWhole(draft.codMaxOrderTotal)) ||
    !isWhole(draft.cartReminderDelayHours, 1) ||
    (['local', 'domestic'] as const).some(
      (region) => draft.express[region].enabled && !isWhole(draft.express[region].surcharge)
    ) ||
    (draft.internationalEnabled &&
      SHIPPING_ZONES.some((key) => {
        const zone = draft.zones[key];
        return (
          zone.enabled &&
          (RATE_KEYS.some((rate) => !isWhole(zone[rate], rate === 'itemsIncluded' ? 1 : 0)) ||
            (zone.freeDeliveryThreshold.trim() !== '' && !isWhole(zone.freeDeliveryThreshold)))
        );
      })) ||
    (draft.freeDeliveryThreshold.trim() !== '' && !isWhole(draft.freeDeliveryThreshold)) ||
    (['local', 'domestic'] as const).some((region) =>
      (['light', 'standard', 'heavy', 'itemsIncluded', 'extraItemCharge'] as const).some(
        (key) => !isWhole(draft[region][key], key === 'itemsIncluded' ? 1 : 0)
      )
    );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShowErrors(true);
    setMessage('');
    if (invalid) return;
    save.mutate({
      store: {
        name: draft.storeName.trim(),
        address: draft.storeAddress.trim(),
        phone: draft.storePhone.trim(),
        email: draft.storeEmail.trim() || null,
      },
      notificationEmail: draft.notificationEmail.trim() || null,
      legal: {
        businessName: draft.businessName.trim(),
        grievanceOfficer: draft.grievanceOfficer.trim(),
      },
      // Back at the start of that day, India time.
      awayUntil: draft.awayUntil ? `${draft.awayUntil}T00:00:00+05:30` : null,
      delivery: {
        localStates: draft.localStates,
        local: toRegion(draft.local),
        domestic: toRegion(draft.domestic),
        freeDeliveryThreshold: draft.freeDeliveryThreshold.trim()
          ? Number(draft.freeDeliveryThreshold)
          : null,
        processingTime: draft.processingTime.trim(),
        express: {
          local: toExpress(draft.express.local),
          domestic: toExpress(draft.express.domestic),
        },
      },
      inventory: { defaultLowStockThreshold: Number(draft.defaultLowStockThreshold) },
      cod: {
        enabled: draft.codEnabled,
        fee: Number(draft.codFee),
        maxOrderTotal: draft.codMaxOrderTotal.trim() ? Number(draft.codMaxOrderTotal) : null,
        localOnly: draft.codLocalOnly,
      },
      cartReminders: {
        enabled: draft.cartRemindersEnabled,
        delayHours: Number(draft.cartReminderDelayHours),
      },
      reviews: { requireApproval: draft.reviewsRequireApproval },
      giftWrap: { enabled: draft.giftWrapEnabled, fee: Number(draft.giftWrapFee) },
      giftCards: {
        sellOnline: draft.giftCardsSellOnline,
        minAmount: Number(draft.giftCardMin),
        maxAmount: Number(draft.giftCardMax),
      },
      newsletter: { enabled: draft.newsletterEnabled },
      international: {
        enabled: draft.internationalEnabled,
        zones: mapZones(draft.zones, toZone),
        blockedCountries: draft.blockedCountries,
      } satisfies InternationalSettings,
      returns: {
        enabled: draft.returnsEnabled,
        changeOfMind: draft.returnsChangeOfMind,
        windowDays: Number(draft.returnWindowDays),
      },
    });
  };

  const region = (key: 'local' | 'domestic') => (
    <FormSection
      single
      id={`settings-${key}`}
      title={t(`admin.settings.region.${key}`)}
      description={t(`admin.settings.regionHint.${key}`)}
    >
      <div className="grid gap-x-4 sm:grid-cols-3">
        {SHIPPING_CLASSES.map((shippingClass) => (
          <FieldInput
            key={shippingClass}
            id={`${key}-${shippingClass}`}
            adornment="₹"
            type="number"
            min="0"
            step="1"
            label={t(`admin.settings.rate.${shippingClass}`)}
            value={draft[key][shippingClass]}
            onChange={(value) => updateRegion(key, shippingClass, value)}
            error={regionError(draft[key], shippingClass)}
          />
        ))}
      </div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <FieldInput
          id={`${key}-included`}
          type="number"
          min="1"
          step="1"
          label={t('admin.settings.itemsIncluded')}
          value={draft[key].itemsIncluded}
          onChange={(value) => updateRegion(key, 'itemsIncluded', value)}
          error={regionError(draft[key], 'itemsIncluded')}
        />
        <FieldInput
          id={`${key}-extra`}
          adornment="₹"
          type="number"
          min="0"
          step="1"
          label={t('admin.settings.extraItemCharge')}
          value={draft[key].extraItemCharge}
          onChange={(value) => updateRegion(key, 'extraItemCharge', value)}
          error={regionError(draft[key], 'extraItemCharge')}
        />
      </div>
      <FieldInput
        id={`${key}-estimate`}
        label={t('admin.settings.estimate')}
        hint={t('admin.settings.estimateHint')}
        value={draft[key].estimate}
        onChange={(value) => updateRegion(key, 'estimate', value)}
      />
    </FormSection>
  );

  const zoneFields = (key: ShippingZone) => {
    const zone = draft.zones[key];
    const countries = [...ZONE_COUNTRIES[key]].sort((a, b) =>
      countryName(a).localeCompare(countryName(b))
    );
    const delivered = countries.filter((code) => !draft.blockedCountries.includes(code)).length;
    return (
      <details key={key} className="group rounded-sm border border-border">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm transition hover:bg-secondary [&::-webkit-details-marker]:hidden">
          <span>
            {t(`admin.settings.international.zone.${key}`)}
            <span className="ms-2 text-xs opacity-65">
              {zone.enabled
                ? t('admin.settings.international.zoneSummary', {
                    delivered,
                    total: countries.length,
                  })
                : t('admin.settings.international.zoneOff')}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className="h-4 w-4 shrink-0 opacity-65 transition group-open:rotate-180"
          />
        </summary>
        <div className="space-y-3 border-t border-border p-3">
          <Toggle
            id={`zone-${key}-enabled`}
            checked={zone.enabled}
            onChange={(on) => updateZone(key, 'enabled', on)}
            label={t('admin.settings.international.zoneEnabled')}
          />
          {zone.enabled && (
            <>
              <div className="grid gap-x-4 sm:grid-cols-3">
                {SHIPPING_CLASSES.map((shippingClass) => (
                  <FieldInput
                    key={shippingClass}
                    id={`zone-${key}-${shippingClass}`}
                    adornment="₹"
                    type="number"
                    min="0"
                    step="1"
                    label={t(`admin.settings.rate.${shippingClass}`)}
                    value={zone[shippingClass]}
                    onChange={(value) => updateZone(key, shippingClass, value)}
                    error={regionError(zone, shippingClass)}
                  />
                ))}
              </div>
              <div className="grid gap-x-4 sm:grid-cols-2">
                <FieldInput
                  id={`zone-${key}-included`}
                  type="number"
                  min="1"
                  step="1"
                  label={t('admin.settings.itemsIncluded')}
                  value={zone.itemsIncluded}
                  onChange={(value) => updateZone(key, 'itemsIncluded', value)}
                  error={regionError(zone, 'itemsIncluded')}
                />
                <FieldInput
                  id={`zone-${key}-extra`}
                  adornment="₹"
                  type="number"
                  min="0"
                  step="1"
                  label={t('admin.settings.extraItemCharge')}
                  value={zone.extraItemCharge}
                  onChange={(value) => updateZone(key, 'extraItemCharge', value)}
                  error={regionError(zone, 'extraItemCharge')}
                />
                <FieldInput
                  id={`zone-${key}-estimate`}
                  label={t('admin.settings.estimate')}
                  hint={t('admin.settings.international.estimateHint')}
                  value={zone.estimate}
                  onChange={(value) => updateZone(key, 'estimate', value)}
                />
                <FieldInput
                  id={`zone-${key}-free`}
                  adornment="₹"
                  type="number"
                  min="0"
                  step="1"
                  label={t('admin.settings.freeDelivery')}
                  hint={t('admin.settings.international.freeDeliveryHint')}
                  value={zone.freeDeliveryThreshold}
                  onChange={(value) => updateZone(key, 'freeDeliveryThreshold', value)}
                  error={
                    showErrors &&
                    zone.freeDeliveryThreshold.trim() !== '' &&
                    !isWhole(zone.freeDeliveryThreshold)
                      ? t('validation.wholeNumber')
                      : undefined
                  }
                />
              </div>
              <div>
                <p className="mb-2 text-xs opacity-70">
                  {t('admin.settings.international.countriesHint')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {countries.map((code) => {
                    const on = !draft.blockedCountries.includes(code);
                    return (
                      <label
                        key={code}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ember/30 ${
                          on
                            ? 'border-ember bg-ember/10 text-ember'
                            : 'border-border line-through opacity-60 hover:bg-secondary'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={(event) => toggleBlocked(code, event.target.checked)}
                          className="sr-only"
                        />
                        {on && <Check aria-hidden="true" className="h-3 w-3" />}
                        {countryName(code)}
                      </label>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </details>
    );
  };

  const toggleLocalState = (state: string, on: boolean) =>
    update(
      'localStates',
      on ? [...draft.localStates, state] : draft.localStates.filter((item) => item !== state)
    );

  return (
    <>
      {!isSuperAdmin && (
        <div className="mb-4">
          <StatusMessage>{t('admin.settings.readOnly')}</StatusMessage>
        </div>
      )}
      <JumpBar />
      <FormCard onSubmit={submit}>
        {/* One fieldset so read-only admins (and a save in flight) can't edit;
            it keeps the form's gap between sections. */}
        <fieldset
          disabled={!isSuperAdmin || save.isPending}
          className="flex min-w-0 flex-col gap-4 sm:gap-5"
        >
          <FormSection
            id="settings-store"
            title={t('admin.settings.storeDetails')}
            description={t('admin.settings.storeDetailsHint')}
          >
            <FieldInput
              id="store-name"
              label={t('admin.settings.storeName')}
              value={draft.storeName}
              onChange={(value) => update('storeName', value)}
              error={showErrors && !draft.storeName.trim() ? t('validation.required') : undefined}
            />
            <PhoneField
              id="store-phone"
              label={t('order.phone')}
              value={draft.storePhone}
              onChange={(value) => update('storePhone', value)}
              error={
                showErrors && validateOptionalPhoneNumber(draft.storePhone)
                  ? t(validateOptionalPhoneNumber(draft.storePhone)!)
                  : undefined
              }
            />
            <div className="md:col-span-2">
              <FieldInput
                id="store-address"
                label={t('admin.settings.storeAddress')}
                value={draft.storeAddress}
                onChange={(value) => update('storeAddress', value)}
              />
            </div>
            <FieldInput
              id="store-email"
              type="email"
              label={t('admin.settings.storeEmail')}
              value={draft.storeEmail}
              onChange={(value) => update('storeEmail', value)}
            />
            <FieldInput
              id="notification-email"
              type="email"
              label={t('admin.settings.notificationEmail')}
              hint={t('admin.settings.notificationEmailHint')}
              value={draft.notificationEmail}
              onChange={(value) => update('notificationEmail', value)}
            />
            <FieldInput
              id="business-name"
              label={t('admin.settings.businessName')}
              hint={t('admin.settings.businessNameHint')}
              value={draft.businessName}
              onChange={(value) => update('businessName', value)}
            />
            <FieldInput
              id="grievance-officer"
              label={t('admin.settings.grievanceOfficer')}
              // Blank: say what the contact page shows meanwhile.
              hint={t(
                draft.grievanceOfficer.trim()
                  ? 'admin.settings.grievanceOfficerHint'
                  : 'admin.settings.grievanceOfficerMissing'
              )}
              value={draft.grievanceOfficer}
              onChange={(value) => update('grievanceOfficer', value)}
            />
            <FieldInput
              id="away-until"
              type="date"
              label={t('admin.settings.awayUntil')}
              hint={t('admin.settings.awayUntilHint')}
              value={draft.awayUntil}
              onChange={(value) => update('awayUntil', value)}
            />
          </FormSection>

          <FormSection
            id="settings-delivery"
            title={t('admin.settings.delivery')}
            description={t('admin.settings.deliveryHint')}
          >
            <FieldInput
              id="free-delivery"
              adornment="₹"
              type="number"
              min="0"
              step="1"
              label={t('admin.settings.freeDelivery')}
              hint={t('admin.settings.freeDeliveryHint')}
              value={draft.freeDeliveryThreshold}
              onChange={(value) => update('freeDeliveryThreshold', value)}
              error={
                showErrors &&
                draft.freeDeliveryThreshold.trim() !== '' &&
                !isWhole(draft.freeDeliveryThreshold)
                  ? t('validation.wholeNumber')
                  : undefined
              }
            />
            <FieldInput
              id="processing-time"
              label={t('admin.settings.processingTime')}
              hint={t('admin.settings.processingTimeHint')}
              value={draft.processingTime}
              onChange={(value) => update('processingTime', value)}
            />
            <details className="group mb-2 rounded-sm border border-border md:col-span-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm transition hover:bg-secondary [&::-webkit-details-marker]:hidden">
                {t('admin.settings.localStates', { count: draft.localStates.length })}
                <ChevronDown
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 opacity-65 transition group-open:rotate-180"
                />
              </summary>
              <div className="flex flex-wrap gap-2 border-t border-border p-3">
                {INDIAN_STATES.map((state) => {
                  const on = draft.localStates.includes(state);
                  return (
                    <label
                      key={state}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ember/30 ${
                        on
                          ? 'border-ember bg-ember/10 text-ember'
                          : 'border-border hover:bg-secondary'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={(event) => toggleLocalState(state, event.target.checked)}
                        className="sr-only"
                      />
                      {on && <Check aria-hidden="true" className="h-3 w-3" />}
                      {state}
                    </label>
                  );
                })}
              </div>
            </details>
          </FormSection>

          {region('local')}
          {region('domestic')}

          <FormSection
            single
            id="settings-international"
            title={t('admin.settings.international.title')}
            description={t('admin.settings.international.hint')}
          >
            <Toggle
              id="international-enabled"
              checked={draft.internationalEnabled}
              onChange={(on) => update('internationalEnabled', on)}
              label={t('admin.settings.international.enabled')}
            />
            {draft.internationalEnabled && (
              <div className="mt-3 space-y-2">{SHIPPING_ZONES.map(zoneFields)}</div>
            )}
          </FormSection>

          <FormSection
            single
            id="settings-express"
            title={t('admin.settings.express.title')}
            description={t('admin.settings.express.hint')}
          >
            {(['local', 'domestic'] as const).map((key) => {
              const option = draft.express[key];
              return (
                <div key={key} className="border-b border-border pb-3 last:border-b-0 last:pb-0">
                  <Toggle
                    id={`express-${key}`}
                    checked={option.enabled}
                    onChange={(on) => updateExpress(key, 'enabled', on)}
                    label={t(`admin.settings.express.enabled.${key}`)}
                  />
                  {option.enabled && (
                    <div className="mt-3 grid gap-x-4 sm:grid-cols-2">
                      <FieldInput
                        id={`express-${key}-surcharge`}
                        adornment="₹"
                        type="number"
                        min="0"
                        step="1"
                        label={t('admin.settings.express.surcharge')}
                        hint={t('admin.settings.express.surchargeHint')}
                        value={option.surcharge}
                        onChange={(value) => updateExpress(key, 'surcharge', value)}
                        error={
                          showErrors && !isWhole(option.surcharge)
                            ? t('validation.wholeNumber')
                            : undefined
                        }
                      />
                      <FieldInput
                        id={`express-${key}-estimate`}
                        label={t('admin.settings.estimate')}
                        hint={t('admin.settings.express.estimateHint')}
                        value={option.estimate}
                        onChange={(value) => updateExpress(key, 'estimate', value)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </FormSection>

          <FormSection
            single
            id="settings-stock"
            title={t('admin.dashboard.tab.stock')}
            description={t('admin.settings.stockHint')}
          >
            <div className="max-w-xs">
              <FieldInput
                id="default-low-stock"
                type="number"
                min="0"
                step="1"
                label={t('admin.settings.defaultLowStock')}
                hint={t('admin.settings.defaultLowStockHint')}
                value={draft.defaultLowStockThreshold}
                onChange={(value) => update('defaultLowStockThreshold', value)}
                error={
                  showErrors && !isWhole(draft.defaultLowStockThreshold)
                    ? t('validation.wholeNumber')
                    : undefined
                }
              />
            </div>
          </FormSection>

          <FormSection
            id="settings-cod"
            title={t('admin.settings.cod.title')}
            description={t('admin.settings.cod.hint')}
          >
            <div className="mb-4 md:col-span-2">
              <Toggle
                id="cod-enabled"
                checked={draft.codEnabled}
                onChange={(value) => update('codEnabled', value)}
                label={t('admin.settings.cod.enabled')}
              />
            </div>
            <FieldInput
              id="cod-fee"
              adornment="₹"
              type="number"
              min="0"
              step="1"
              label={t('admin.settings.cod.fee')}
              hint={t('admin.settings.cod.feeHint')}
              value={draft.codFee}
              onChange={(value) => update('codFee', value)}
              error={showErrors && !isWhole(draft.codFee) ? t('validation.wholeNumber') : undefined}
            />
            <FieldInput
              id="cod-max"
              adornment="₹"
              type="number"
              min="0"
              step="1"
              label={t('admin.settings.cod.maxOrderTotal')}
              hint={t('admin.settings.cod.maxOrderTotalHint')}
              value={draft.codMaxOrderTotal}
              onChange={(value) => update('codMaxOrderTotal', value)}
              error={
                showErrors &&
                draft.codMaxOrderTotal.trim() !== '' &&
                !isWhole(draft.codMaxOrderTotal)
                  ? t('validation.wholeNumber')
                  : undefined
              }
            />
            <div className="mb-4 md:col-span-2">
              <Toggle
                id="cod-local-only"
                checked={draft.codLocalOnly}
                onChange={(value) => update('codLocalOnly', value)}
                label={t('admin.settings.cod.localOnly')}
              />
            </div>
          </FormSection>

          <FormSection
            id="settings-returns"
            title={t('admin.settings.returns.title')}
            description={t('admin.settings.returns.hint')}
          >
            <div className="mb-4 md:col-span-2">
              <Toggle
                id="returns-enabled"
                checked={draft.returnsEnabled}
                onChange={(value) => update('returnsEnabled', value)}
                label={t('admin.settings.returns.enabled')}
              />
            </div>
            {draft.returnsEnabled && (
              <>
                <div className="mb-4 md:col-span-2">
                  <Toggle
                    id="returns-change-of-mind"
                    checked={draft.returnsChangeOfMind}
                    onChange={(value) => update('returnsChangeOfMind', value)}
                    label={t('admin.settings.returns.changeOfMind')}
                  />
                </div>
                <FieldInput
                  id="return-window-days"
                  type="number"
                  min="1"
                  step="1"
                  label={t('admin.settings.returns.windowDays')}
                  value={draft.returnWindowDays}
                  onChange={(value) => update('returnWindowDays', value)}
                  error={
                    showErrors && !returnWindowValid(draft.returnWindowDays)
                      ? t('admin.settings.returns.windowDaysInvalid')
                      : undefined
                  }
                />
              </>
            )}
          </FormSection>

          <FormSection
            id="settings-gift-wrap"
            title={t('admin.settings.giftWrap.title')}
            description={t('admin.settings.giftWrap.hint')}
          >
            <div className="mb-4 md:col-span-2">
              <Toggle
                id="gift-wrap-enabled"
                checked={draft.giftWrapEnabled}
                onChange={(value) => update('giftWrapEnabled', value)}
                label={t('admin.settings.giftWrap.enabled')}
              />
            </div>
            <FieldInput
              id="gift-wrap-fee"
              adornment="₹"
              type="number"
              min="0"
              step="1"
              label={t('admin.settings.giftWrap.fee')}
              value={draft.giftWrapFee}
              onChange={(value) => update('giftWrapFee', value)}
              error={
                showErrors && !isWhole(draft.giftWrapFee) ? t('validation.wholeNumber') : undefined
              }
            />
          </FormSection>

          <FormSection
            id="settings-gift-cards"
            title={t('admin.settings.giftCards.title')}
            description={t('admin.settings.giftCards.hint')}
          >
            <div className="mb-4 md:col-span-2">
              <Toggle
                id="gift-cards-sell-online"
                checked={draft.giftCardsSellOnline}
                onChange={(value) => update('giftCardsSellOnline', value)}
                label={t('admin.settings.giftCards.sellOnline')}
              />
            </div>
            {draft.giftCardsSellOnline && (
              <>
                <FieldInput
                  id="gift-card-min"
                  adornment="₹"
                  type="number"
                  min="100"
                  step="1"
                  label={t('admin.settings.giftCards.min')}
                  value={draft.giftCardMin}
                  onChange={(value) => update('giftCardMin', value)}
                  error={
                    showErrors && giftCardRangeError(draft) === 'min'
                      ? t('admin.settings.giftCards.rangeInvalid')
                      : undefined
                  }
                />
                <FieldInput
                  id="gift-card-max"
                  adornment="₹"
                  type="number"
                  min="100"
                  step="1"
                  label={t('admin.settings.giftCards.max')}
                  value={draft.giftCardMax}
                  onChange={(value) => update('giftCardMax', value)}
                  error={
                    showErrors && giftCardRangeError(draft) === 'max'
                      ? t('admin.settings.giftCards.rangeInvalid')
                      : undefined
                  }
                />
              </>
            )}
          </FormSection>

          <FormSection
            id="settings-newsletter"
            title={t('admin.settings.newsletter.title')}
            description={t('admin.settings.newsletter.hint')}
          >
            <div className="md:col-span-2">
              <Toggle
                id="newsletter-enabled"
                checked={draft.newsletterEnabled}
                onChange={(value) => update('newsletterEnabled', value)}
                label={t('admin.settings.newsletter.enabled')}
              />
            </div>
          </FormSection>

          <FormSection
            id="settings-cart-reminders"
            title={t('admin.settings.cartReminders.title')}
            description={t('admin.settings.cartReminders.hint')}
          >
            <div className="mb-4 md:col-span-2">
              <Toggle
                id="cart-reminders-enabled"
                checked={draft.cartRemindersEnabled}
                onChange={(value) => update('cartRemindersEnabled', value)}
                label={t('admin.settings.cartReminders.enabled')}
              />
            </div>
            <FieldInput
              id="cart-reminder-delay"
              type="number"
              min="1"
              step="1"
              label={t('admin.settings.cartReminders.delayHours')}
              hint={t('admin.settings.cartReminders.delayHoursHint')}
              value={draft.cartReminderDelayHours}
              onChange={(value) => update('cartReminderDelayHours', value)}
              error={
                showErrors && !isWhole(draft.cartReminderDelayHours, 1)
                  ? t('validation.wholeNumber')
                  : undefined
              }
            />
          </FormSection>

          <FormSection
            single
            id="settings-reviews"
            title={t('admin.settings.reviews.title')}
            description={t('admin.settings.reviews.hint')}
          >
            <Toggle
              id="reviews-require-approval"
              checked={draft.reviewsRequireApproval}
              onChange={(value) => update('reviewsRequireApproval', value)}
              label={t('admin.settings.reviews.requireApproval')}
            />
          </FormSection>
        </fieldset>

        {isSuperAdmin && (
          <FormActions
            dirty={leaveGuard.dirty}
            error={message || (showErrors && invalid ? t('admin.settings.fixErrors') : undefined)}
          >
            <Button variant="ember" loading={save.isPending}>
              {t('admin.settings.save')}
            </Button>
          </FormActions>
        )}
      </FormCard>
      {leaveGuard.dialog}
    </>
  );
}
