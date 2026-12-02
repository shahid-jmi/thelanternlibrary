import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import type { AdminCategory } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminProducts, useSaveProduct } from '@/app/queries/products';
import { useAdminCategories } from '@/app/queries/categories';
import { validatePrice, validateRequired } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { FieldInput, FieldSelect, FieldTextArea } from '@/app/components/FormField';
import MultiImageField, {
  slotsFromImages,
  toImageUpload,
  type ImageSlot,
} from '@/app/components/admin/MultiImageField';
import type { ImageUpload, ItemImage } from '@/app/api/types';
import { Button, Toggle } from '@/app/components/ui';
import StockFormFields, {
  toStockFormValues,
  toStockPayload,
  validateStockForm,
  type StockFormValues,
} from '@/app/components/admin/StockFormFields';
import { focusFirstInvalid } from '@/app/lib/scroll';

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
      <Link
        to="/admin/dashboard?tab=products"
        className="mb-8 inline-flex items-center gap-2 text-sm opacity-75 transition hover:opacity-100"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('admin.admins.backToDashboard')}
      </Link>
      <h1 className="mb-8 text-3xl tracking-[0.05em]">
        {product ? t('admin.form.editProductHeading') : t('admin.form.addProductHeading')}
      </h1>
      <ProductForm
        key={product?._id ?? 'new'}
        initial={{
          nameEn: product?.name.en ?? '',
          nameUr: product?.name.ur ?? '',
          descEn: product?.description.en ?? '',
          descUr: product?.description.ur ?? '',
          category: product?.category._id ?? fallbackCategoryId,
          price: product ? String(product.price) : '',
          isAvailable: product?.isAvailable ?? true,
          isFeatured: product?.isFeatured ?? false,
          stock: toStockFormValues(product),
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

interface ProductFormInitial {
  nameEn: string;
  nameUr: string;
  descEn: string;
  descUr: string;
  category: string;
  price: string;
  isAvailable: boolean;
  isFeatured: boolean;
  stock: StockFormValues;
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
  onSave: (
    payload: {
      name: { en: string; ur: string };
      description: { en: string; ur: string };
      category: string;
      price: number;
      isAvailable: boolean;
      isFeatured: boolean;
    } & ReturnType<typeof toStockPayload>,
    images: ImageUpload
  ) => Promise<void>;
}) {
  const { t } = useTranslation();
  const nameEn = useValidatedField(validateRequired, initial.nameEn);
  const [nameUr, setNameUr] = useState(initial.nameUr);
  const descEn = useValidatedField(validateRequired, initial.descEn);
  const [descUr, setDescUr] = useState(initial.descUr);
  const [category, setCategory] = useState(initial.category);
  const price = useValidatedField(validatePrice, initial.price);
  const [isAvailable, setIsAvailable] = useState(initial.isAvailable);
  const [isFeatured, setIsFeatured] = useState(initial.isFeatured);
  const [stock, setStock] = useState<StockFormValues>(initial.stock);
  const [showStockErrors, setShowStockErrors] = useState(false);
  const [imageSlots, setImageSlots] = useState<ImageSlot[]>(() => slotsFromImages(images));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [imagePreparing, setImagePreparing] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const stockErrors = validateStockForm(stock);
    setShowStockErrors(true);
    const errors = [
      nameEn.validateNow(),
      descEn.validateNow(),
      price.validateNow(),
      stockErrors.stock,
      stockErrors.lowStockThreshold,
    ];
    if (errors.some(Boolean)) {
      focusFirstInvalid(event.currentTarget);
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
          isAvailable,
          isFeatured,
          ...toStockPayload(stock),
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
    <form onSubmit={submit} noValidate className="rounded-sm border border-border bg-card p-6">
      <div className="grid gap-4 md:grid-cols-2">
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
        <FieldInput
          id="product-price"
          type="number"
          min="0"
          step="1"
          label={t('admin.form.price')}
          value={price.value}
          onChange={price.onChange}
          onBlur={price.onBlur}
          error={price.error ? t(price.error) : undefined}
        />
        <StockFormFields
          idPrefix="product"
          values={stock}
          onChange={setStock}
          showErrors={showStockErrors}
          inheritLabel={t('admin.stock.classFromCategory')}
        />
        <div className="md:col-span-2">
          <MultiImageField
            label={t('admin.images.label')}
            slots={imageSlots}
            onChange={setImageSlots}
            onPreparingChange={setImagePreparing}
          />
        </div>
        <div className="flex items-center gap-6 pt-6">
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
      </div>
      {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
      <div className="mt-5 flex gap-3">
        <Button loading={saving} disabled={imagePreparing}>
          {saving ? t('admin.form.saving') : t('admin.form.saveProduct')}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('admin.form.cancel')}
        </Button>
      </div>
    </form>
  );
}
