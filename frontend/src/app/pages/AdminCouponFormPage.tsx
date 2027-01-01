import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/AuthContext';
import { DISCOUNT_TYPES, type CouponPayload, type DiscountType } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminCoupon, useSaveCoupon } from '@/app/queries/coupons';
import { endOfDayIso, startOfDayIso, toDateInput } from '@/app/lib/format';
import { formSnapshot, useUnsavedChanges } from '@/app/lib/useUnsavedChanges';
import PageFrame from '@/app/components/PageFrame';
import { AdminFormHeader, FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { FieldInput, FieldSelect } from '@/app/components/FormField';
import { Button } from '@/app/components/ui';
import Toggle from '@/app/components/ui/Toggle';

const BACK_TO = '/admin/dashboard?tab=coupons';
const CODE_PATTERN = /^[A-Z0-9_-]{3,30}$/;

interface CouponFormValues {
  code: string;
  description: string;
  discountType: DiscountType;
  value: string;
  maxDiscount: string;
  minSubtotal: string;
  startsAt: string;
  endsAt: string;
  usageLimit: string;
  oncePerCustomer: boolean;
  firstOrderOnly: boolean;
  signedInOnly: boolean;
  showInPopup: boolean;
  isActive: boolean;
}

type Errors = Partial<Record<keyof CouponFormValues, string>>;

const wholeNumber = (value: string) => /^\d+$/.test(value.trim());
const optionalNumber = (value: string) => (value.trim() ? Number(value) : null);
// Whole days in the admin's own time zone (Srinagar): a coupon runs from the
// start of its first day to the end of its last, so "Ends 31 Dec" includes
// all of 31 December.
const optionalStart = (day: string) => (day ? startOfDayIso(day) : null);
const optionalEnd = (day: string) => (day ? endOfDayIso(day) : null);

export default function AdminCouponFormPage() {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const couponQuery = useAdminCoupon(id);
  const saveCoupon = useSaveCoupon();
  const coupon = id ? (couponQuery.data ?? null) : null;
  const goBack = () => navigate(BACK_TO);

  // Coupons give money away: only super admins create or change them.
  if (!isSuperAdmin) return <Navigate to={BACK_TO} replace />;

  if (id && couponQuery.isPending) {
    return (
      <PageFrame compact>
        <Loader label={t('admin.coupons.loading')} />
      </PageFrame>
    );
  }

  if (id && !coupon) {
    return (
      <PageFrame compact>
        <StatusMessage tone="error">{t('admin.form.notFound')}</StatusMessage>
      </PageFrame>
    );
  }

  return (
    <PageFrame compact>
      <AdminFormHeader
        title={coupon ? t('admin.coupons.editHeading') : t('admin.coupons.addHeading')}
        intro={t('admin.coupons.formIntro')}
      />
      <CouponForm
        key={coupon?._id ?? 'new'}
        usedCount={coupon?.usedCount ?? 0}
        initial={{
          code: coupon?.code ?? '',
          description: coupon?.description ?? '',
          discountType: coupon?.discountType ?? 'percent',
          value: coupon ? String(coupon.value) : '',
          maxDiscount: coupon?.maxDiscount != null ? String(coupon.maxDiscount) : '',
          minSubtotal: coupon?.minSubtotal != null ? String(coupon.minSubtotal) : '',
          startsAt: coupon?.startsAt ? toDateInput(coupon.startsAt) : '',
          endsAt: coupon?.endsAt ? toDateInput(coupon.endsAt) : '',
          usageLimit: coupon?.usageLimit != null ? String(coupon.usageLimit) : '',
          oncePerCustomer: coupon?.oncePerCustomer ?? false,
          firstOrderOnly: coupon?.firstOrderOnly ?? false,
          signedInOnly: coupon?.signedInOnly ?? false,
          showInPopup: coupon?.showInPopup ?? false,
          isActive: coupon?.isActive ?? true,
        }}
        onCancel={goBack}
        onSave={async (payload) => {
          await saveCoupon.mutateAsync({ id: coupon?._id, payload });
          goBack();
        }}
      />
    </PageFrame>
  );
}

function CouponForm({
  initial,
  usedCount,
  onCancel,
  onSave,
}: {
  initial: CouponFormValues;
  usedCount: number;
  onCancel: () => void;
  onSave: (payload: CouponPayload) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const leaveGuard = useUnsavedChanges(formSnapshot(values) !== formSnapshot(initial));
  const set =
    <K extends keyof CouponFormValues>(key: K) =>
    (value: CouponFormValues[K]) =>
      setValues((current) => ({ ...current, [key]: value }));
  const isPercent = values.discountType === 'percent';

  const validate = (): Errors => {
    const next: Errors = {};
    if (!CODE_PATTERN.test(values.code.trim().toUpperCase())) {
      next.code = t('admin.coupons.codeInvalid');
    }
    // The offer's headline in the popup and at checkout.
    if (!values.description.trim()) next.description = t('admin.coupons.descriptionRequired');
    if (!wholeNumber(values.value) || Number(values.value) < 1) {
      next.value = t('admin.coupons.valueInvalid');
    } else if (isPercent && Number(values.value) > 100) {
      next.value = t('admin.coupons.percentTooHigh');
    }
    for (const key of ['maxDiscount', 'minSubtotal', 'usageLimit'] as const) {
      if (values[key].trim() && !wholeNumber(values[key])) {
        next[key] = t('admin.coupons.wholeNumber');
      }
    }
    if (values.usageLimit.trim() && Number(values.usageLimit) < 1) {
      next.usageLimit = t('admin.coupons.wholeNumber');
    }
    // The same day for both is a one-day coupon.
    if (values.startsAt && values.endsAt && values.endsAt < values.startsAt) {
      next.endsAt = t('admin.coupons.endBeforeStart');
    }
    return next;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    setError('');
    try {
      await onSave({
        code: values.code.trim().toUpperCase(),
        description: values.description.trim(),
        discountType: values.discountType,
        value: Number(values.value),
        maxDiscount: isPercent ? optionalNumber(values.maxDiscount) : null,
        minSubtotal: optionalNumber(values.minSubtotal),
        startsAt: optionalStart(values.startsAt),
        endsAt: optionalEnd(values.endsAt),
        usageLimit: optionalNumber(values.usageLimit),
        oncePerCustomer: values.oncePerCustomer,
        firstOrderOnly: values.firstOrderOnly,
        signedInOnly: values.signedInOnly,
        showInPopup: values.showInPopup,
        isActive: values.isActive,
      });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <FormCard onSubmit={submit}>
        <FormSection
          title={t('admin.coupons.section.discount')}
          description={t('admin.coupons.section.discountHint')}
        >
          <FieldInput
            id="coupon-code"
            label={t('admin.coupons.code')}
            hint={t('admin.coupons.codeHint')}
            dir="ltr"
            autoCapitalize="characters"
            placeholder="EID10"
            value={values.code}
            onChange={(value) => set('code')(value.toUpperCase())}
            error={errors.code}
          />
          <FieldInput
            id="coupon-description"
            label={t('admin.coupons.description')}
            hint={t('admin.coupons.descriptionHint')}
            maxLength={160}
            value={values.description}
            onChange={set('description')}
            error={errors.description}
          />
          <FieldSelect
            id="coupon-type"
            label={t('admin.coupons.type')}
            value={values.discountType}
            onChange={(value) => set('discountType')(value as DiscountType)}
          >
            {DISCOUNT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`admin.coupons.typeOption.${type}`)}
              </option>
            ))}
          </FieldSelect>
          <FieldInput
            id="coupon-value"
            adornment={isPercent ? '%' : '₹'}
            type="number"
            min="1"
            step="1"
            label={isPercent ? t('admin.coupons.valuePercent') : t('admin.coupons.valueRupees')}
            value={values.value}
            onChange={set('value')}
            error={errors.value}
          />
          {isPercent && (
            <FieldInput
              id="coupon-max"
              adornment="₹"
              type="number"
              min="0"
              step="1"
              label={t('admin.coupons.maxDiscount')}
              hint={t('admin.coupons.maxDiscountHint')}
              value={values.maxDiscount}
              onChange={set('maxDiscount')}
              error={errors.maxDiscount}
            />
          )}
          <FieldInput
            id="coupon-min"
            adornment="₹"
            type="number"
            min="0"
            step="1"
            label={t('admin.coupons.minSubtotal')}
            hint={t('admin.coupons.minSubtotalHint')}
            value={values.minSubtotal}
            onChange={set('minSubtotal')}
            error={errors.minSubtotal}
          />
        </FormSection>

        <FormSection
          title={t('admin.coupons.section.dates')}
          description={t('admin.coupons.section.datesHint')}
        >
          <FieldInput
            id="coupon-starts"
            type="date"
            label={t('admin.coupons.startsAt')}
            value={values.startsAt}
            onChange={set('startsAt')}
          />
          <FieldInput
            id="coupon-ends"
            type="date"
            label={t('admin.coupons.endsAt')}
            value={values.endsAt}
            onChange={set('endsAt')}
            error={errors.endsAt}
          />
        </FormSection>

        <FormSection
          title={t('admin.coupons.section.limits')}
          description={t('admin.coupons.section.limitsHint', { count: usedCount })}
        >
          <FieldInput
            id="coupon-limit"
            type="number"
            min="1"
            step="1"
            label={t('admin.coupons.usageLimit')}
            hint={t('admin.coupons.usageLimitHint')}
            value={values.usageLimit}
            onChange={set('usageLimit')}
            error={errors.usageLimit}
          />
          {/* Level with the box beside it, not the middle of its row (which
              includes the hint under the box): the label's height down,
              then centred on a box-tall strip. */}
          <div className="flex items-center md:mt-[1.625rem] md:h-11 md:self-start">
            <Toggle
              id="coupon-once"
              checked={values.oncePerCustomer}
              onChange={set('oncePerCustomer')}
              label={t('admin.coupons.oncePerCustomer')}
            />
          </div>
          <div className="md:col-span-2">
            <Toggle
              id="coupon-first-order"
              checked={values.firstOrderOnly}
              onChange={set('firstOrderOnly')}
              label={t('admin.coupons.firstOrderOnly')}
              description={t('admin.coupons.firstOrderOnlyHint')}
            />
            <Toggle
              id="coupon-signed-in"
              checked={values.signedInOnly}
              onChange={set('signedInOnly')}
              label={t('admin.coupons.signedInOnly')}
              description={t('admin.coupons.signedInOnlyHint')}
            />
            <Toggle
              id="coupon-show-in-popup"
              checked={values.showInPopup}
              onChange={set('showInPopup')}
              label={t('admin.coupons.showInPopup')}
              description={t('admin.coupons.showInPopupHint')}
            />
          </div>
        </FormSection>

        <FormSection
          title={t('admin.form.section.visibility')}
          description={t('admin.coupons.section.activeHint')}
        >
          <div className="mb-4 md:col-span-2">
            <Toggle
              id="coupon-active"
              checked={values.isActive}
              onChange={set('isActive')}
              label={t('admin.coupons.activeToggle')}
            />
          </div>
        </FormSection>

        <FormActions error={error} dirty={leaveGuard.dirty}>
          <Button variant="ember" loading={saving}>
            {saving ? t('admin.form.saving') : t('admin.coupons.save')}
          </Button>
          <Button type="button" variant="outline" onClick={() => leaveGuard.confirmLeave(onCancel)}>
            {t('admin.form.cancel')}
          </Button>
        </FormActions>
      </FormCard>
      {leaveGuard.dialog}
    </>
  );
}
