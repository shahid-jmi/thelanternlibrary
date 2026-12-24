import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { GalleryPhotoPayload } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminGalleryPhotos, useSaveGalleryPhoto } from '@/app/queries/gallery';
import { validateOptionalYear, validateRequired } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { formSnapshot, useUnsavedChanges } from '@/app/lib/useUnsavedChanges';
import PageFrame from '@/app/components/PageFrame';
import { AdminFormHeader, FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { FieldInput } from '@/app/components/FormField';
import ImageUploadField from '@/app/components/ImageUploadField';
import { Button } from '@/app/components/ui';

const BACK_TO = '/admin/dashboard?tab=gallery';

export default function AdminGalleryFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const photosQuery = useAdminGalleryPhotos();
  const savePhoto = useSaveGalleryPhoto();

  const photo = id ? (photosQuery.data?.find((item) => item._id === id) ?? null) : null;
  const goBack = () => navigate(BACK_TO);

  if (id && photosQuery.isPending) {
    return (
      <PageFrame compact>
        <Loader label={t('admin.gallery.loading')} />
      </PageFrame>
    );
  }

  if (id && !photo) {
    return (
      <PageFrame compact>
        <StatusMessage tone="error">{t('admin.form.notFound')}</StatusMessage>
      </PageFrame>
    );
  }

  return (
    <PageFrame compact>
      <AdminFormHeader
        title={photo ? t('admin.gallery.editHeading') : t('admin.gallery.addHeading')}
      />
      <GalleryPhotoForm
        key={photo?._id ?? 'new'}
        initial={{
          captionEn: photo?.caption.en ?? '',
          captionUr: photo?.caption.ur ?? '',
          eventYear: photo?.eventYear ? String(photo.eventYear) : '',
        }}
        imageUrl={photo?.image.url}
        onCancel={goBack}
        onSave={async (payload, imageFile) => {
          await savePhoto.mutateAsync({ id: photo?._id, payload, imageFile });
          goBack();
        }}
      />
    </PageFrame>
  );
}

function GalleryPhotoForm({
  initial,
  imageUrl,
  onCancel,
  onSave,
}: {
  initial: { captionEn: string; captionUr: string; eventYear: string };
  imageUrl?: string;
  onCancel: () => void;
  onSave: (payload: GalleryPhotoPayload, imageFile: File | null) => Promise<void>;
}) {
  const { t } = useTranslation();
  const captionEn = useValidatedField(validateRequired, initial.captionEn);
  const [captionUr, setCaptionUr] = useState(initial.captionUr);
  const eventYear = useValidatedField(validateOptionalYear, initial.eventYear);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageError, setImageError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [imagePreparing, setImagePreparing] = useState(false);
  // Fields in the same order as `initial`; any picked photo counts as a change.
  const leaveGuard = useUnsavedChanges(
    formSnapshot([captionEn.value, captionUr, eventYear.value]) !==
      formSnapshot([initial.captionEn, initial.captionUr, initial.eventYear]) || imageFile !== null
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    // A new photo needs an image; an edit can keep the existing one.
    const missingImage = !imageUrl && !imageFile;
    setImageError(missingImage ? t('admin.gallery.imageRequired') : '');
    const errors = [captionEn.validateNow(), eventYear.validateNow()];
    if (errors.some(Boolean) || missingImage) {
      // The form reveals the first invalid field (revealErrorsOnSubmit).
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          caption: { en: captionEn.value.trim(), ur: captionUr.trim() || undefined },
          eventYear: eventYear.value.trim() ? Number(eventYear.value) : null,
        },
        imageFile
      );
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
          title={t('admin.form.section.photo')}
          description={t('admin.form.section.galleryPhotoHint')}
          single
          className="max-w-md"
        >
          <div>
            <ImageUploadField
              label={t('admin.gallery.photo')}
              file={imageFile}
              onFileChange={(file) => {
                setImageFile(file);
                if (file) setImageError('');
              }}
              onPreparingChange={setImagePreparing}
              existingUrl={imageUrl}
            />
            {imageError && <p className="mt-1.5 text-xs text-destructive">{imageError}</p>}
          </div>
        </FormSection>
        <FormSection
          title={t('admin.form.section.caption')}
          description={t('admin.form.section.captionHint')}
        >
          <FieldInput
            id="gallery-caption-en"
            label={t('admin.gallery.captionEn')}
            hint={t('admin.gallery.captionHint')}
            dir="ltr"
            value={captionEn.value}
            onChange={captionEn.onChange}
            onBlur={captionEn.onBlur}
            error={captionEn.error ? t(captionEn.error) : undefined}
          />
          <FieldInput
            id="gallery-caption-ur"
            label={t('admin.gallery.captionUr')}
            dir="rtl"
            value={captionUr}
            onChange={setCaptionUr}
          />
          <FieldInput
            id="gallery-year"
            label={t('admin.gallery.year')}
            hint={t('admin.gallery.yearHint')}
            type="number"
            dir="ltr"
            placeholder="2025"
            value={eventYear.value}
            onChange={eventYear.onChange}
            onBlur={eventYear.onBlur}
            error={eventYear.error ? t(eventYear.error) : undefined}
          />
        </FormSection>
        <FormActions error={error} dirty={leaveGuard.dirty}>
          <Button variant="ember" loading={saving} disabled={imagePreparing}>
            {saving ? t('admin.form.saving') : t('admin.gallery.save')}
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
