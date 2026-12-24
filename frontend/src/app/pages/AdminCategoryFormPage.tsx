import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { SHIPPING_CLASSES, type CategoryPayload, type ShippingClass } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminCategories, useSaveCategory } from '@/app/queries/categories';
import { useAuth } from '@/app/auth/AuthContext';
import { validateRequired, validateSlug } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { formSnapshot, useUnsavedChanges } from '@/app/lib/useUnsavedChanges';
import PageFrame from '@/app/components/PageFrame';
import { AdminFormHeader, FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { FieldInput, FieldSelect, FieldTextArea } from '@/app/components/FormField';
import ImageUploadField from '@/app/components/ImageUploadField';
import { Button, Toggle } from '@/app/components/ui';

export default function AdminCategoryFormPage() {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const categoriesQuery = useAdminCategories();
  const saveCategory = useSaveCategory();

  if (!isSuperAdmin) {
    return <Navigate to="/admin/dashboard?tab=categories" replace />;
  }

  const category = id ? (categoriesQuery.data?.find((item) => item._id === id) ?? null) : null;

  const goBack = () => navigate('/admin/dashboard?tab=categories');

  if (id && categoriesQuery.isPending) {
    return (
      <PageFrame compact>
        <Loader label={t('common.loadingCategory')} />
      </PageFrame>
    );
  }

  if (id && !categoriesQuery.isPending && !category) {
    return (
      <PageFrame compact>
        <StatusMessage tone="error">{t('admin.form.notFound')}</StatusMessage>
      </PageFrame>
    );
  }

  return (
    <PageFrame compact>
      <AdminFormHeader
        title={category ? t('admin.form.editCategoryHeading') : t('admin.form.addCategoryHeading')}
      />
      <CategoryForm
        key={category?._id ?? 'new'}
        initial={{
          nameEn: category?.name.en ?? '',
          nameUr: category?.name.ur ?? '',
          slug: category?.slug ?? '',
          taglineEn: category?.tagline?.en ?? '',
          taglineUr: category?.tagline?.ur ?? '',
          descriptionEn: category?.description?.en ?? '',
          descriptionUr: category?.description?.ur ?? '',
          isActive: category?.isActive ?? true,
          shippingClass: category?.shippingClass ?? 'standard',
        }}
        coverImageUrl={category?.coverImage?.url}
        onCancel={goBack}
        onSave={async (payload, coverImageFile) => {
          await saveCategory.mutateAsync({ id: category?._id, payload, coverImageFile });
          goBack();
        }}
      />
    </PageFrame>
  );
}

interface CategoryFormInitial {
  nameEn: string;
  nameUr: string;
  slug: string;
  taglineEn: string;
  taglineUr: string;
  descriptionEn: string;
  descriptionUr: string;
  isActive: boolean;
  shippingClass: ShippingClass;
}

function formToPayload(
  nameEn: string,
  nameUr: string,
  slug: string,
  taglineEn: string,
  taglineUr: string,
  descriptionEn: string,
  descriptionUr: string,
  isActive: boolean,
  shippingClass: ShippingClass
): CategoryPayload {
  const payload: CategoryPayload = {
    name: { en: nameEn, ur: nameUr || undefined },
    slug: slug.trim().toLowerCase(),
    tagline: { en: taglineEn, ur: taglineUr || undefined },
    isActive,
    shippingClass,
  };
  if (descriptionEn.trim()) {
    payload.description = { en: descriptionEn, ur: descriptionUr || undefined };
  }
  return payload;
}

function CategoryForm({
  initial,
  coverImageUrl,
  onCancel,
  onSave,
}: {
  initial: CategoryFormInitial;
  coverImageUrl?: string;
  onCancel: () => void;
  onSave: (payload: CategoryPayload, coverImageFile: File | null) => Promise<void>;
}) {
  const { t } = useTranslation();
  const nameEn = useValidatedField(validateRequired, initial.nameEn);
  const [nameUr, setNameUr] = useState(initial.nameUr);
  const slug = useValidatedField(validateSlug, initial.slug);
  const taglineEn = useValidatedField(validateRequired, initial.taglineEn);
  const [taglineUr, setTaglineUr] = useState(initial.taglineUr);
  const [descriptionEn, setDescriptionEn] = useState(initial.descriptionEn);
  const [descriptionUr, setDescriptionUr] = useState(initial.descriptionUr);
  const [isActive, setIsActive] = useState(initial.isActive);
  const [shippingClass, setShippingClass] = useState<ShippingClass>(initial.shippingClass);
  const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [imagePreparing, setImagePreparing] = useState(false);
  // Fields in the same order as `initial`; any picked photo counts as a change.
  const leaveGuard = useUnsavedChanges(
    formSnapshot([
      nameEn.value,
      nameUr,
      slug.value,
      taglineEn.value,
      taglineUr,
      descriptionEn,
      descriptionUr,
      isActive,
      shippingClass,
    ]) !==
      formSnapshot([
        initial.nameEn,
        initial.nameUr,
        initial.slug,
        initial.taglineEn,
        initial.taglineUr,
        initial.descriptionEn,
        initial.descriptionUr,
        initial.isActive,
        initial.shippingClass,
      ]) || coverImageFile !== null
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = [nameEn.validateNow(), taglineEn.validateNow(), slug.validateNow()];
    if (errors.some(Boolean)) {
      // The form reveals the first invalid field (revealErrorsOnSubmit).
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(
        formToPayload(
          nameEn.value,
          nameUr,
          slug.value,
          taglineEn.value,
          taglineUr,
          descriptionEn,
          descriptionUr,
          isActive,
          shippingClass
        ),
        coverImageFile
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
          title={t('admin.form.section.details')}
          description={t('admin.form.section.categoryDetailsHint')}
        >
          <FieldInput
            id="category-name-en"
            label={t('admin.form.nameEn')}
            dir="ltr"
            value={nameEn.value}
            onChange={nameEn.onChange}
            onBlur={nameEn.onBlur}
            error={nameEn.error ? t(nameEn.error) : undefined}
          />
          <FieldInput
            id="category-name-ur"
            label={t('admin.form.nameUr')}
            dir="rtl"
            value={nameUr}
            onChange={setNameUr}
          />
          <FieldInput
            id="category-tagline-en"
            label={t('admin.form.taglineEn')}
            dir="ltr"
            value={taglineEn.value}
            onChange={taglineEn.onChange}
            onBlur={taglineEn.onBlur}
            error={taglineEn.error ? t(taglineEn.error) : undefined}
          />
          <FieldInput
            id="category-tagline-ur"
            label={t('admin.form.taglineUr')}
            dir="rtl"
            value={taglineUr}
            onChange={setTaglineUr}
          />
          <FieldInput
            id="category-slug"
            label={t('admin.form.slug')}
            hint={t('admin.form.slugHint')}
            dir="ltr"
            placeholder="dried-flowers"
            value={slug.value}
            onChange={slug.onChange}
            onBlur={slug.onBlur}
            error={slug.error ? t(slug.error) : undefined}
          />
        </FormSection>
        <FormSection
          title={t('admin.form.section.description')}
          description={t('admin.form.section.categoryDescriptionHint')}
        >
          <FieldTextArea
            id="category-description-en"
            label={t('admin.form.descEn')}
            dir="ltr"
            value={descriptionEn}
            onChange={setDescriptionEn}
          />
          <FieldTextArea
            id="category-description-ur"
            label={t('admin.form.descUr')}
            dir="rtl"
            value={descriptionUr}
            onChange={setDescriptionUr}
          />
        </FormSection>
        <FormSection
          title={t('admin.form.section.coverPhoto')}
          description={t('admin.form.section.categoryCoverHint')}
          single
          className="max-w-md"
        >
          <ImageUploadField
            label={t('admin.form.coverImage')}
            file={coverImageFile}
            onFileChange={setCoverImageFile}
            onPreparingChange={setImagePreparing}
            existingUrl={coverImageUrl}
          />
        </FormSection>
        <FormSection
          title={t('admin.form.section.shipping')}
          description={t('admin.form.section.shippingHint')}
        >
          <FieldSelect
            id="category-shipping-class"
            label={t('admin.stock.shippingClass')}
            hint={t('admin.stock.categoryClassHint')}
            value={shippingClass}
            onChange={(value) => setShippingClass(value as ShippingClass)}
          >
            {SHIPPING_CLASSES.map((item) => (
              <option key={item} value={item}>
                {t(`admin.stock.class.${item}`)}
              </option>
            ))}
          </FieldSelect>
        </FormSection>
        <FormSection
          title={t('admin.form.section.visibility')}
          description={t('admin.form.section.categoryVisibilityHint')}
        >
          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <Toggle
              id="category-active"
              checked={isActive}
              onChange={setIsActive}
              label={t('admin.admins.active')}
            />
          </div>
        </FormSection>
        <FormActions error={error}>
          <Button variant="ember" loading={saving} disabled={imagePreparing}>
            {saving ? t('admin.form.saving') : t('admin.form.saveCategory')}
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
