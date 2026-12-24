import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { AdminCategory, ProductPayload } from '@/app/api/types';
import {
  DEFAULT_PERSONALIZATION_MAX_LENGTH,
  MAX_PERSONALIZATION_MAX_LENGTH,
  MIN_PERSONALIZATION_MAX_LENGTH,
  PERSONALIZATION_LABEL_MAX,
  validateMaxLength,
} from '@/app/lib/personalization';
import { getErrorMessage } from '@/app/api/client';
import { useAdminProducts, useSaveProduct } from '@/app/queries/products';
import { useAdminCategories } from '@/app/queries/categories';
import {
  toCompareAtPrice,
  validateCompareAtPrice,
  validateItemSlug,
  validatePrice,
  validateRequired,
} from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { formSnapshot, useUnsavedChanges } from '@/app/lib/useUnsavedChanges';
import PageFrame from '@/app/components/PageFrame';
import { AdminFormHeader, FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { FieldInput, FieldSelect, FieldTextArea } from '@/app/components/FormField';
import MultiImageField, {
  slotsFromImages,
  toImageUpload,
  type ImageSlot,
} from '@/app/components/admin/MultiImageField';
import ShopCardPreview from '@/app/components/admin/ShopCardPreview';
import type { ImageUpload, ItemImage } from '@/app/api/types';
import { Button, Toggle } from '@/app/components/ui';
import StockFormFields, {
  toStockFormValues,
  toStockPayload,
  validateStockForm,
  type StockFormValues,
} from '@/app/components/admin/StockFormFields';

export default function AdminProductFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const productsQuery = useAdminProducts();
  const categoriesQuery = useAdminCategories();
  const saveProduct = useSaveProduct();

  const product = id ? (productsQuery.data?.find((item) => item._id === id) ?? null) : null;
  const categories = categoriesQuery.data ?? [];

  const goBack = () => navigate('/admin/dashboard?tab=products');

  if ((id && productsQuery.isPending) || categoriesQuery.isPending) {
    return (
      <PageFrame compact>
        <Loader label={t('common.loadingProduct')} />
      </PageFrame>
    );
  }

  if (id && !productsQuery.isPending && !product) {
    return (
      <PageFrame compact>
        <StatusMessage tone="error">{t('admin.form.notFound')}</StatusMessage>
      </PageFrame>
    );
  }

  const fallbackCategoryId = categories.find((category) => category.isActive)?._id ?? '';

  return (
    <PageFrame compact>
      <AdminFormHeader
        title={product ? t('admin.form.editProductHeading') : t('admin.form.addProductHeading')}
      />
      <ProductForm
        key={product?._id ?? 'new'}
        initial={{
          nameEn: product?.name.en ?? '',
          nameUr: product?.name.ur ?? '',
          descEn: product?.description.en ?? '',
          descUr: product?.description.ur ?? '',
          category: product?.category._id ?? fallbackCategoryId,
          price: product ? String(product.price) : '',
          compareAtPrice: product?.compareAtPrice != null ? String(product.compareAtPrice) : '',
          slug: product?.slug ?? '',
          isAvailable: product?.isAvailable ?? true,
          isFeatured: product?.isFeatured ?? false,
          stock: toStockFormValues(product),
          personalizationEnabled: product?.personalizationEnabled ?? false,
          personalizationLabelEn: product?.personalizationLabel?.en ?? '',
          personalizationLabelUr: product?.personalizationLabel?.ur ?? '',
          personalizationMaxLength:
            product?.personalizationMaxLength != null
              ? String(product.personalizationMaxLength)
              : '',
        }}
        images={product?.images}
        categories={categories}
        onCancel={goBack}
        onSave={async (payload, images) => {
          await saveProduct.mutateAsync({ id: product?._id, payload, images });
          goBack();
        }}
      />
    </PageFrame>
  );
}

/** What the form holds, for spotting unsaved changes. Fixed key order. */
const snapshotOf = (values: ProductFormInitial, imageIds: string[]) =>
  formSnapshot({
    nameEn: values.nameEn,
    nameUr: values.nameUr,
    descEn: values.descEn,
    descUr: values.descUr,
    category: values.category,
    price: values.price,
    compareAtPrice: values.compareAtPrice,
    slug: values.slug,
    isAvailable: values.isAvailable,
    isFeatured: values.isFeatured,
    stock: values.stock,
    personalizationEnabled: values.personalizationEnabled,
    personalizationLabelEn: values.personalizationLabelEn,
    personalizationLabelUr: values.personalizationLabelUr,
    personalizationMaxLength: values.personalizationMaxLength,
    imageIds,
  });

interface ProductFormInitial {
  nameEn: string;
  nameUr: string;
  descEn: string;
  descUr: string;
  category: string;
  price: string;
  compareAtPrice: string;
  slug: string;
  isAvailable: boolean;
  isFeatured: boolean;
  stock: StockFormValues;
  personalizationEnabled: boolean;
  personalizationLabelEn: string;
  personalizationLabelUr: string;
  /** Blank = the default limit. */
  personalizationMaxLength: string;
}

function ProductForm({
  initial,
  images,
  categories,
  onCancel,
  onSave,
}: {
  initial: ProductFormInitial;
  images?: ItemImage[];
  categories: AdminCategory[];
  onCancel: () => void;
  onSave: (payload: ProductPayload, images: ImageUpload) => Promise<void>;
}) {
  const { t } = useTranslation();
  const nameEn = useValidatedField(validateRequired, initial.nameEn);
  const [nameUr, setNameUr] = useState(initial.nameUr);
  const descEn = useValidatedField(validateRequired, initial.descEn);
  const [descUr, setDescUr] = useState(initial.descUr);
  const [category, setCategory] = useState(initial.category);
  const price = useValidatedField(validatePrice, initial.price);
  const [compareAtPrice, setCompareAtPrice] = useState(initial.compareAtPrice);
  const [showCompareAtError, setShowCompareAtError] = useState(false);
  const compareAtError = validateCompareAtPrice(compareAtPrice, price.value);
  const [slug, setSlug] = useState(initial.slug);
  const [showSlugError, setShowSlugError] = useState(false);
  const slugError = validateItemSlug(slug);
  const [isAvailable, setIsAvailable] = useState(initial.isAvailable);
  const [isFeatured, setIsFeatured] = useState(initial.isFeatured);
  const [stock, setStock] = useState<StockFormValues>(initial.stock);
  const [showStockErrors, setShowStockErrors] = useState(false);
  const [personalizationEnabled, setPersonalizationEnabled] = useState(
    initial.personalizationEnabled
  );
  const [personalizationLabelEn, setPersonalizationLabelEn] = useState(
    initial.personalizationLabelEn
  );
  const [personalizationLabelUr, setPersonalizationLabelUr] = useState(
    initial.personalizationLabelUr
  );
  const personalizationMaxLength = useValidatedField(
    validateMaxLength,
    initial.personalizationMaxLength
  );
  const [imageSlots, setImageSlots] = useState<ImageSlot[]>(() => slotsFromImages(images));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [imagePreparing, setImagePreparing] = useState(false);

  const [startSnapshot] = useState(() =>
    snapshotOf(
      initial,
      slotsFromImages(images).map((slot) => slot.id)
    )
  );
  const leaveGuard = useUnsavedChanges(
    snapshotOf(
      {
        nameEn: nameEn.value,
        nameUr: nameUr,
        descEn: descEn.value,
        descUr: descUr,
        category: category,
        price: price.value,
        compareAtPrice: compareAtPrice,
        slug: slug,
        isAvailable: isAvailable,
        isFeatured: isFeatured,
        stock: stock,
        personalizationEnabled: personalizationEnabled,
        personalizationLabelEn: personalizationLabelEn,
        personalizationLabelUr: personalizationLabelUr,
        personalizationMaxLength: personalizationMaxLength.value,
      },
      imageSlots.map((slot) => slot.id)
    ) !== startSnapshot
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const stockErrors = validateStockForm(stock);
    setShowStockErrors(true);
    setShowCompareAtError(true);
    setShowSlugError(true);
    const errors = [
      nameEn.validateNow(),
      descEn.validateNow(),
      price.validateNow(),
      compareAtError,
      slugError,
      stockErrors.stock,
      stockErrors.lowStockThreshold,
      personalizationEnabled ? personalizationMaxLength.validateNow() : undefined,
    ];
    if (errors.some(Boolean)) {
      // The form reveals the first invalid field (revealErrorsOnSubmit).
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          name: { en: nameEn.value, ur: nameUr },
          description: { en: descEn.value, ur: descUr },
          category,
          price: Number(price.value),
          compareAtPrice: toCompareAtPrice(compareAtPrice),
          // Only an edited address is sent; otherwise it follows the title.
          slug: slug.trim().toLowerCase() === initial.slug ? '' : slug.trim().toLowerCase(),
          isAvailable,
          isFeatured,
          ...toStockPayload(stock),
          personalizationEnabled,
          personalizationLabel: { en: personalizationLabelEn, ur: personalizationLabelUr },
          // Blank (or unusable while turned off) = the default.
          personalizationMaxLength:
            personalizationMaxLength.value.trim() &&
            !validateMaxLength(personalizationMaxLength.value)
              ? Number(personalizationMaxLength.value)
              : null,
        },
        toImageUpload(imageSlots)
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_17rem] xl:items-start xl:gap-8">
      <FormCard onSubmit={submit}>
        <FormSection
          stacked
          title={t('admin.form.section.details')}
          description={t('admin.form.section.detailsHint')}
        >
          <FieldInput
            id="product-name-en"
            label={t('admin.form.nameEn')}
            dir="ltr"
            value={nameEn.value}
            onChange={nameEn.onChange}
            onBlur={nameEn.onBlur}
            error={nameEn.error ? t(nameEn.error) : undefined}
          />
          <FieldInput
            id="product-name-ur"
            label={t('admin.form.nameUr')}
            dir="rtl"
            value={nameUr}
            onChange={setNameUr}
          />
          {/* Alone on its row: the full width, not half with a gap beside it. */}
          <div className="md:col-span-2">
            <FieldSelect
              id="product-category"
              label={t('admin.form.category')}
              value={category}
              onChange={setCategory}
            >
              {categories.map((item) => (
                <option key={item._id} value={item._id} disabled={!item.isActive}>
                  {/* The tagline ("Phone covers") says what the category holds;
                  the name ("Kashmir in Your Palm") is the storefront title. */}
                  {item.tagline?.en?.trim() || item.name.en}
                  {!item.isActive ? ` (${t('admin.admins.inactive').toLowerCase()})` : ''}
                </option>
              ))}
            </FieldSelect>
          </div>
        </FormSection>
        <FormSection
          stacked
          title={t('admin.form.section.price')}
          description={t('admin.form.section.priceHint')}
        >
          <FieldInput
            id="product-price"
            adornment="₹"
            type="number"
            min="0"
            step="1"
            label={t('admin.form.price')}
            value={price.value}
            onChange={price.onChange}
            onBlur={price.onBlur}
            error={price.error ? t(price.error) : undefined}
          />
          <FieldInput
            id="product-compare-at-price"
            adornment="₹"
            type="number"
            min="0"
            step="1"
            label={t('admin.form.compareAtPrice')}
            hint={t('admin.form.compareAtPriceHint')}
            value={compareAtPrice}
            onChange={setCompareAtPrice}
            onBlur={() => setShowCompareAtError(true)}
            error={showCompareAtError && compareAtError ? t(compareAtError) : undefined}
          />
        </FormSection>
        <FormSection
          stacked
          title={t('admin.form.section.description')}
          description={t('admin.form.section.descriptionHint')}
        >
          <FieldTextArea
            id="product-desc-en"
            label={t('admin.form.descEn')}
            dir="ltr"
            value={descEn.value}
            onChange={descEn.onChange}
            onBlur={descEn.onBlur}
            error={descEn.error ? t(descEn.error) : undefined}
          />
          <FieldTextArea
            id="product-desc-ur"
            label={t('admin.form.descUr')}
            dir="rtl"
            value={descUr}
            onChange={setDescUr}
          />
        </FormSection>
        <FormSection
          stacked
          title={t('admin.form.section.photos')}
          description={t('admin.form.section.photosHint')}
          single
        >
          <div>
            <MultiImageField
              label={t('admin.images.label')}
              slots={imageSlots}
              onChange={setImageSlots}
              onPreparingChange={setImagePreparing}
            />
          </div>
        </FormSection>
        <FormSection
          stacked
          title={t('admin.form.section.stock')}
          description={t('admin.form.section.stockHint')}
        >
          <StockFormFields
            idPrefix="product"
            values={stock}
            onChange={setStock}
            showErrors={showStockErrors}
            inheritLabel={t('admin.stock.classFromCategory')}
          />
        </FormSection>
        <FormSection
          stacked
          title={t('admin.personalization.section')}
          description={t('admin.personalization.hint')}
        >
          <div className="mb-4 md:col-span-2">
            <Toggle
              id="product-personalization"
              checked={personalizationEnabled}
              onChange={setPersonalizationEnabled}
              label={t('admin.personalization.enabled')}
            />
          </div>
          {personalizationEnabled && (
            <>
              <FieldInput
                id="product-personalization-label-en"
                label={t('admin.personalization.labelEn')}
                hint={t('admin.personalization.labelHint')}
                placeholder={t('personalization.defaultLabel')}
                dir="ltr"
                maxLength={PERSONALIZATION_LABEL_MAX}
                value={personalizationLabelEn}
                onChange={setPersonalizationLabelEn}
              />
              <FieldInput
                id="product-personalization-label-ur"
                label={t('admin.personalization.labelUr')}
                dir="rtl"
                maxLength={PERSONALIZATION_LABEL_MAX}
                value={personalizationLabelUr}
                onChange={setPersonalizationLabelUr}
              />
              <FieldInput
                id="product-personalization-max-length"
                type="number"
                min={String(MIN_PERSONALIZATION_MAX_LENGTH)}
                step="1"
                label={t('admin.personalization.maxLength')}
                hint={t('admin.personalization.maxLengthHint', {
                  count: DEFAULT_PERSONALIZATION_MAX_LENGTH,
                })}
                placeholder={String(DEFAULT_PERSONALIZATION_MAX_LENGTH)}
                value={personalizationMaxLength.value}
                onChange={personalizationMaxLength.onChange}
                onBlur={personalizationMaxLength.onBlur}
                error={
                  personalizationMaxLength.error
                    ? t(personalizationMaxLength.error, {
                        min: MIN_PERSONALIZATION_MAX_LENGTH,
                        max: MAX_PERSONALIZATION_MAX_LENGTH,
                      })
                    : undefined
                }
              />
            </>
          )}
        </FormSection>
        <FormSection
          stacked
          title={t('admin.form.section.visibility')}
          description={t('admin.form.section.visibilityHint')}
        >
          <div className="md:col-span-2">
            <Toggle
              id="product-available"
              checked={isAvailable}
              onChange={setIsAvailable}
              label={t('admin.dashboard.available')}
            />
            <Toggle
              id="product-featured"
              checked={isFeatured}
              onChange={setIsFeatured}
              label={t('admin.dashboard.featured')}
            />
          </div>
          <div className="mt-5 md:col-span-2 md:max-w-[calc(50%-0.625rem)]">
            <FieldInput
              id="product-slug"
              label={t('admin.form.slug')}
              hint={t('admin.form.itemSlugHint', {
                path: `/product/${slug.trim().toLowerCase() || '…'}`,
              })}
              dir="ltr"
              autoCapitalize="none"
              value={slug}
              onChange={setSlug}
              onBlur={() => setShowSlugError(true)}
              error={showSlugError && slugError ? t(slugError) : undefined}
            />
          </div>
        </FormSection>
        <FormActions error={error} dirty={leaveGuard.dirty}>
          <Button variant="ember" loading={saving} disabled={imagePreparing}>
            {saving ? t('admin.form.saving') : t('admin.form.saveProduct')}
          </Button>
          <Button type="button" variant="outline" onClick={() => leaveGuard.confirmLeave(onCancel)}>
            {t('admin.form.cancel')}
          </Button>
        </FormActions>
      </FormCard>
      <ShopCardPreview
        title={nameEn.value}
        tags={[categories.find((item) => item._id === category)?.name.en ?? '']}
        aspect="aspect-[4/5]"
        price={price.value}
        compareAtPrice={compareAtPrice}
        cover={imageSlots[0]}
        isAvailable={isAvailable}
        isFeatured={isFeatured}
      />
      {leaveGuard.dialog}
    </div>
  );
}
