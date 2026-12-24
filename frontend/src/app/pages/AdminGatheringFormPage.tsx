import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { GatheringPayload } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminGatherings, useSaveGathering } from '@/app/queries/gatherings';
import { validateRequired } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { formSnapshot, useUnsavedChanges } from '@/app/lib/useUnsavedChanges';
import { toDateTimeLocal } from '@/app/lib/format';
import PageFrame from '@/app/components/PageFrame';
import { AdminFormHeader, FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { FieldInput, FieldTextArea } from '@/app/components/FormField';
import { Button } from '@/app/components/ui';
import Toggle from '@/app/components/ui/Toggle';

const BACK_TO = '/admin/dashboard?tab=gatherings';

type CapacityErrorKey = 'validation.required' | 'admin.gatherings.capacityInvalid';

const validateCapacity = (value: string): CapacityErrorKey | undefined => {
  if (!value.trim()) return 'validation.required';
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 1000
    ? undefined
    : 'admin.gatherings.capacityInvalid';
};

const optionalText = (en: string, ur: string) =>
  en.trim() ? { en: en.trim(), ur: ur.trim() || undefined } : undefined;

export default function AdminGatheringFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const gatheringsQuery = useAdminGatherings();
  const saveGathering = useSaveGathering();

  const gathering = id ? (gatheringsQuery.data?.find((item) => item._id === id) ?? null) : null;
  const goBack = () => navigate(BACK_TO);

  if (id && gatheringsQuery.isPending) {
    return (
      <PageFrame compact>
        <Loader label={t('admin.gatherings.loading')} />
      </PageFrame>
    );
  }

  if (id && !gathering) {
    return (
      <PageFrame compact>
        <StatusMessage tone="error">{t('admin.form.notFound')}</StatusMessage>
      </PageFrame>
    );
  }

  return (
    <PageFrame compact>
      <AdminFormHeader
        title={gathering ? t('admin.gatherings.editHeading') : t('admin.gatherings.addHeading')}
      />
      <GatheringForm
        key={gathering?._id ?? 'new'}
        initial={{
          titleEn: gathering?.title.en ?? '',
          titleUr: gathering?.title.ur ?? '',
          venueEn: gathering?.venue.en ?? '',
          venueUr: gathering?.venue.ur ?? '',
          descriptionEn: gathering?.description?.en ?? '',
          descriptionUr: gathering?.description?.ur ?? '',
          startsAt: gathering ? toDateTimeLocal(gathering.startsAt) : '',
          capacity: gathering?.capacity ? String(gathering.capacity) : '',
          isLive: gathering?.isLive ?? false,
        }}
        onCancel={goBack}
        onSave={async (payload) => {
          await saveGathering.mutateAsync({ id: gathering?._id, payload });
          goBack();
        }}
      />
    </PageFrame>
  );
}

function GatheringForm({
  initial,
  onCancel,
  onSave,
}: {
  initial: {
    titleEn: string;
    titleUr: string;
    venueEn: string;
    venueUr: string;
    descriptionEn: string;
    descriptionUr: string;
    startsAt: string;
    capacity: string;
    isLive: boolean;
  };
  onCancel: () => void;
  onSave: (payload: GatheringPayload) => Promise<void>;
}) {
  const { t } = useTranslation();
  const titleEn = useValidatedField(validateRequired, initial.titleEn);
  const [titleUr, setTitleUr] = useState(initial.titleUr);
  const venueEn = useValidatedField(validateRequired, initial.venueEn);
  const [venueUr, setVenueUr] = useState(initial.venueUr);
  const [descriptionEn, setDescriptionEn] = useState(initial.descriptionEn);
  const [descriptionUr, setDescriptionUr] = useState(initial.descriptionUr);
  const startsAt = useValidatedField(validateRequired, initial.startsAt);
  const capacity = useValidatedField(validateCapacity, initial.capacity);
  const [isLive, setIsLive] = useState(initial.isLive);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // Fields in the same order as `initial`; any picked photo counts as a change.
  const leaveGuard = useUnsavedChanges(
    formSnapshot([
      titleEn.value,
      titleUr,
      venueEn.value,
      venueUr,
      descriptionEn,
      descriptionUr,
      startsAt.value,
      capacity.value,
      isLive,
    ]) !==
      formSnapshot([
        initial.titleEn,
        initial.titleUr,
        initial.venueEn,
        initial.venueUr,
        initial.descriptionEn,
        initial.descriptionUr,
        initial.startsAt,
        initial.capacity,
        initial.isLive,
      ])
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = [
      titleEn.validateNow(),
      startsAt.validateNow(),
      venueEn.validateNow(),
      capacity.validateNow(),
    ];
    if (errors.some(Boolean)) {
      // The form reveals the first invalid field (revealErrorsOnSubmit).
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        title: { en: titleEn.value.trim(), ur: titleUr.trim() || undefined },
        venue: { en: venueEn.value.trim(), ur: venueUr.trim() || undefined },
        description: optionalText(descriptionEn, descriptionUr),
        // datetime-local is in the admin's own time zone (Srinagar).
        startsAt: new Date(startsAt.value).toISOString(),
        capacity: Number(capacity.value),
        isLive,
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
          title={t('admin.form.section.details')}
          description={t('admin.form.section.gatheringDetailsHint')}
        >
          <FieldInput
            id="gathering-title-en"
            label={t('admin.gatherings.titleEn')}
            hint={t('admin.gatherings.titleHint')}
            dir="ltr"
            value={titleEn.value}
            onChange={titleEn.onChange}
            onBlur={titleEn.onBlur}
            error={titleEn.error ? t(titleEn.error) : undefined}
          />
          <FieldInput
            id="gathering-title-ur"
            label={t('admin.gatherings.titleUr')}
            dir="rtl"
            value={titleUr}
            onChange={setTitleUr}
          />
          <FieldInput
            id="gathering-starts-at"
            type="datetime-local"
            label={t('admin.gatherings.startsAt')}
            dir="ltr"
            value={startsAt.value}
            onChange={startsAt.onChange}
            onBlur={startsAt.onBlur}
            error={startsAt.error ? t(startsAt.error) : undefined}
          />
          <FieldInput
            id="gathering-capacity"
            type="number"
            min="1"
            step="1"
            label={t('admin.gatherings.capacity')}
            hint={t('admin.gatherings.capacityHint')}
            dir="ltr"
            value={capacity.value}
            onChange={capacity.onChange}
            onBlur={capacity.onBlur}
            error={capacity.error ? t(capacity.error) : undefined}
          />
        </FormSection>
        <FormSection
          title={t('admin.form.section.venue')}
          description={t('admin.form.section.venueHint')}
        >
          <FieldInput
            id="gathering-venue-en"
            label={t('admin.gatherings.venueEn')}
            hint={t('admin.gatherings.venueHint')}
            dir="ltr"
            value={venueEn.value}
            onChange={venueEn.onChange}
            onBlur={venueEn.onBlur}
            error={venueEn.error ? t(venueEn.error) : undefined}
          />
          <FieldInput
            id="gathering-venue-ur"
            label={t('admin.gatherings.venueUr')}
            dir="rtl"
            value={venueUr}
            onChange={setVenueUr}
          />
        </FormSection>
        <FormSection
          title={t('admin.form.section.description')}
          description={t('admin.form.section.gatheringDescriptionHint')}
        >
          <FieldTextArea
            id="gathering-description-en"
            label={t('admin.gatherings.descriptionEn')}
            hint={t('admin.gatherings.descriptionHint')}
            dir="ltr"
            value={descriptionEn}
            onChange={setDescriptionEn}
          />
          <FieldTextArea
            id="gathering-description-ur"
            label={t('admin.gatherings.descriptionUr')}
            dir="rtl"
            value={descriptionUr}
            onChange={setDescriptionUr}
          />
        </FormSection>
        <FormSection
          title={t('admin.form.section.visibility')}
          description={t('admin.form.section.gatheringVisibilityHint')}
        >
          <div className="mb-4 md:col-span-2">
            <Toggle
              id="gathering-live"
              checked={isLive}
              onChange={setIsLive}
              label={t('admin.gatherings.liveToggle')}
            />
            <p className="mt-2 text-xs italic opacity-65">{t('admin.gatherings.liveToggleHint')}</p>
          </div>
        </FormSection>
        <FormActions error={error}>
          <Button variant="ember" loading={saving}>
            {saving ? t('admin.form.saving') : t('admin.gatherings.save')}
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
