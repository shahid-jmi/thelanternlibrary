import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BOOK_GENRES, BOOK_LANGUAGES, type BookGenre, type BookLanguage } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminBooks, useSaveBook } from '@/app/queries/books';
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
import { FormActions, FormCard, FormSection, AdminFormHeader } from '@/app/components/FormLayout';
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

export default function AdminBookFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const booksQuery = useAdminBooks();
  const saveBook = useSaveBook();

  const book = id ? (booksQuery.data?.find((item) => item._id === id) ?? null) : null;

  if (id && booksQuery.isPending) {
    return (
      <PageFrame compact>
        <Loader label={t('common.loadingBook')} />
      </PageFrame>
    );
  }

  if (id && !booksQuery.isPending && !book) {
    return (
      <PageFrame compact>
        <StatusMessage tone="error">{t('admin.form.notFound')}</StatusMessage>
      </PageFrame>
    );
  }

  const titleEn = book?.title.en ?? '';
  const titleUr = book?.title.ur ?? '';
  const author = book?.author ?? '';
  const descEn = book?.description.en ?? '';
  const descUr = book?.description.ur ?? '';
  const price = book ? String(book.price) : '';
  const compareAtPrice = book?.compareAtPrice != null ? String(book.compareAtPrice) : '';
  const slug = book?.slug ?? '';
  const genre = book?.genre ?? 'fiction';
  const language = book?.language ?? 'english';
  const isAvailable = book?.isAvailable ?? true;
  const isFeatured = book?.isFeatured ?? false;

  const goBack = () => navigate('/admin/dashboard?tab=books');

  return (
    <PageFrame compact>
      <AdminFormHeader
        title={book ? t('admin.form.editBookHeading') : t('admin.form.addBookHeading')}
      />
      <BookForm
        key={book?._id ?? 'new'}
        initial={{
          titleEn,
          titleUr,
          author,
          descEn,
          descUr,
          price,
          compareAtPrice,
          slug,
          genre,
          language,
          isAvailable,
          isFeatured,
          stock: toStockFormValues(book),
        }}
        images={book?.images}
        onCancel={goBack}
        onSave={async (payload, images) => {
          await saveBook.mutateAsync({ id: book?._id, payload, images });
          goBack();
        }}
      />
    </PageFrame>
  );
}

/** What the form holds, for spotting unsaved changes. Fixed key order. */
const snapshotOf = (values: BookFormInitial, imageIds: string[]) =>
  formSnapshot({
    titleEn: values.titleEn,
    titleUr: values.titleUr,
    author: values.author,
    descEn: values.descEn,
    descUr: values.descUr,
    price: values.price,
    compareAtPrice: values.compareAtPrice,
    slug: values.slug,
    genre: values.genre,
    language: values.language,
    isAvailable: values.isAvailable,
    isFeatured: values.isFeatured,
    stock: values.stock,
    imageIds,
  });

interface BookFormInitial {
  titleEn: string;
  titleUr: string;
  author: string;
  descEn: string;
  descUr: string;
  price: string;
  compareAtPrice: string;
  slug: string;
  genre: BookGenre;
  language: BookLanguage;
  isAvailable: boolean;
  isFeatured: boolean;
  stock: StockFormValues;
}

function BookForm({
  initial,
  images,
  onCancel,
  onSave,
}: {
  initial: BookFormInitial;
  images?: ItemImage[];
  onCancel: () => void;
  onSave: (
    payload: {
      title: { en: string; ur: string };
      description: { en: string; ur: string };
      author: string;
      price: number;
      compareAtPrice: number | null;
      slug: string;
      genre: BookGenre;
      language: BookLanguage;
      isAvailable: boolean;
      isFeatured: boolean;
    } & ReturnType<typeof toStockPayload>,
    images: ImageUpload
  ) => Promise<void>;
}) {
  const { t } = useTranslation();
  const titleEn = useValidatedField(validateRequired, initial.titleEn);
  const [titleUr, setTitleUr] = useState(initial.titleUr);
  const author = useValidatedField(validateRequired, initial.author);
  const descEn = useValidatedField(validateRequired, initial.descEn);
  const [descUr, setDescUr] = useState(initial.descUr);
  const price = useValidatedField(validatePrice, initial.price);
  const [compareAtPrice, setCompareAtPrice] = useState(initial.compareAtPrice);
  const [showCompareAtError, setShowCompareAtError] = useState(false);
  const compareAtError = validateCompareAtPrice(compareAtPrice, price.value);
  const [slug, setSlug] = useState(initial.slug);
  const [showSlugError, setShowSlugError] = useState(false);
  const slugError = validateItemSlug(slug);
  const [genre, setGenre] = useState<BookGenre>(initial.genre);
  const [language, setLanguage] = useState<BookLanguage>(initial.language);
  const [isAvailable, setIsAvailable] = useState(initial.isAvailable);
  const [isFeatured, setIsFeatured] = useState(initial.isFeatured);
  const [stock, setStock] = useState<StockFormValues>(initial.stock);
  const [showStockErrors, setShowStockErrors] = useState(false);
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
        titleEn: titleEn.value,
        titleUr: titleUr,
        author: author.value,
        descEn: descEn.value,
        descUr: descUr,
        price: price.value,
        compareAtPrice: compareAtPrice,
        slug: slug,
        genre: genre,
        language: language,
        isAvailable: isAvailable,
        isFeatured: isFeatured,
        stock: stock,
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
      titleEn.validateNow(),
      author.validateNow(),
      descEn.validateNow(),
      price.validateNow(),
      compareAtError,
      slugError,
      stockErrors.stock,
      stockErrors.lowStockThreshold,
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
          title: { en: titleEn.value, ur: titleUr },
          description: { en: descEn.value, ur: descUr },
          author: author.value,
          price: Number(price.value),
          compareAtPrice: toCompareAtPrice(compareAtPrice),
          // Only an edited address is sent; otherwise it follows the title.
          slug: slug.trim().toLowerCase() === initial.slug ? '' : slug.trim().toLowerCase(),
          genre,
          language,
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
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_17rem] xl:items-start xl:gap-8">
      <FormCard onSubmit={submit}>
        <FormSection
          stacked
          title={t('admin.form.section.details')}
          description={t('admin.form.section.detailsHint')}
        >
          <FieldInput
            id="book-title-en"
            label={t('admin.form.titleEn')}
            dir="ltr"
            value={titleEn.value}
            onChange={titleEn.onChange}
            onBlur={titleEn.onBlur}
            error={titleEn.error ? t(titleEn.error) : undefined}
          />
          <FieldInput
            id="book-title-ur"
            label={t('admin.form.titleUr')}
            dir="rtl"
            value={titleUr}
            onChange={setTitleUr}
          />
          <FieldInput
            id="book-author"
            label={t('admin.form.author')}
            value={author.value}
            onChange={author.onChange}
            onBlur={author.onBlur}
            error={author.error ? t(author.error) : undefined}
          />
          <FieldSelect
            id="book-genre"
            label={t('admin.form.genre')}
            value={genre}
            onChange={(value) => setGenre(value as BookGenre)}
          >
            {BOOK_GENRES.map((item) => (
              <option key={item} value={item}>
                {t(`genre.${item}`)}
              </option>
            ))}
          </FieldSelect>
          {/* Alone on its row: the full width, as Category on the product form. */}
          <div className="md:col-span-2">
            <FieldSelect
              id="book-language"
              label={t('admin.form.language')}
              value={language}
              onChange={(value) => setLanguage(value as BookLanguage)}
            >
              {BOOK_LANGUAGES.map((item) => (
                <option key={item} value={item}>
                  {t(`bookLanguage.${item}`)}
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
            id="book-price"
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
            id="book-compare-at-price"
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
            id="book-desc-en"
            label={t('admin.form.descEn')}
            dir="ltr"
            value={descEn.value}
            onChange={descEn.onChange}
            onBlur={descEn.onBlur}
            error={descEn.error ? t(descEn.error) : undefined}
          />
          <FieldTextArea
            id="book-desc-ur"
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
            idPrefix="book"
            values={stock}
            onChange={setStock}
            showErrors={showStockErrors}
            inheritLabel={t('admin.stock.classDefault')}
          />
        </FormSection>
        <FormSection
          stacked
          title={t('admin.form.section.visibility')}
          description={t('admin.form.section.visibilityHint')}
        >
          <div className="md:col-span-2">
            <Toggle
              id="book-available"
              checked={isAvailable}
              onChange={setIsAvailable}
              label={t('admin.dashboard.available')}
            />
            <Toggle
              id="book-featured"
              checked={isFeatured}
              onChange={setIsFeatured}
              label={t('admin.dashboard.featured')}
            />
          </div>
          <div className="mt-5 md:col-span-2 md:max-w-[calc(50%-0.625rem)]">
            <FieldInput
              id="book-slug"
              label={t('admin.form.slug')}
              hint={t('admin.form.itemSlugHint', {
                path: `/book/${slug.trim().toLowerCase() || '…'}`,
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
            {saving ? t('admin.form.saving') : t('admin.form.save')}
          </Button>
          <Button type="button" variant="outline" onClick={() => leaveGuard.confirmLeave(onCancel)}>
            {t('admin.form.cancel')}
          </Button>
        </FormActions>
      </FormCard>
      <ShopCardPreview
        title={titleEn.value}
        subtitle={author.value}
        tags={[t(`genre.${genre}`), t(`bookLanguage.${language}`)]}
        aspect="aspect-[2/3]"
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
