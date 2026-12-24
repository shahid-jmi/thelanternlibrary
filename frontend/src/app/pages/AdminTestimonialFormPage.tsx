import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { TESTIMONIAL_QUOTE_MAX_LENGTH, type TestimonialPayload } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminTestimonials, useSaveTestimonial } from '@/app/queries/testimonials';
import { validateRequired } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { formSnapshot, useUnsavedChanges } from '@/app/lib/useUnsavedChanges';
import PageFrame from '@/app/components/PageFrame';
import { AdminFormHeader, FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { FieldInput, FieldTextArea } from '@/app/components/FormField';
import { Button } from '@/app/components/ui';
import Toggle from '@/app/components/ui/Toggle';

const BACK_TO = '/admin/dashboard?tab=testimonials';

type QuoteErrorKey = 'validation.required' | 'admin.testimonials.quoteTooLong';

const validateQuote = (value: string): QuoteErrorKey | undefined =>
  validateRequired(value) ??
  (value.trim().length > TESTIMONIAL_QUOTE_MAX_LENGTH
    ? 'admin.testimonials.quoteTooLong'
    : undefined);

/** Optional localized field: undefined when the English value is blank. */
const optionalText = (en: string, ur: string) =>
  en.trim() ? { en: en.trim(), ur: ur.trim() || undefined } : undefined;

export default function AdminTestimonialFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const testimonialsQuery = useAdminTestimonials();
  const saveTestimonial = useSaveTestimonial();

  const testimonial = id ? (testimonialsQuery.data?.find((item) => item._id === id) ?? null) : null;
  const goBack = () => navigate(BACK_TO);

  if (id && testimonialsQuery.isPending) {
    return (
      <PageFrame compact>
        <Loader label={t('admin.testimonials.loading')} />
      </PageFrame>
    );
  }

  if (id && !testimonial) {
    return (
      <PageFrame compact>
        <StatusMessage tone="error">{t('admin.form.notFound')}</StatusMessage>
      </PageFrame>
    );
  }

  return (
    <PageFrame compact>
      <AdminFormHeader
        title={
          testimonial ? t('admin.testimonials.editHeading') : t('admin.testimonials.addHeading')
        }
        intro={t('admin.testimonials.consentHint')}
      />
      <TestimonialForm
        key={testimonial?._id ?? 'new'}
        initial={{
          quoteEn: testimonial?.quote.en ?? '',
          quoteUr: testimonial?.quote.ur ?? '',
          nameEn: testimonial?.name.en ?? '',
          nameUr: testimonial?.name.ur ?? '',
          cityEn: testimonial?.city?.en ?? '',
          cityUr: testimonial?.city?.ur ?? '',
          isPublished: testimonial?.isPublished ?? true,
        }}
        onCancel={goBack}
        onSave={async (payload) => {
          await saveTestimonial.mutateAsync({ id: testimonial?._id, payload });
          goBack();
        }}
      />
    </PageFrame>
  );
}

function TestimonialForm({
  initial,
  onCancel,
  onSave,
}: {
  initial: {
    quoteEn: string;
    quoteUr: string;
    nameEn: string;
    nameUr: string;
    cityEn: string;
    cityUr: string;
    isPublished: boolean;
  };
  onCancel: () => void;
  onSave: (payload: TestimonialPayload) => Promise<void>;
}) {
  const { t } = useTranslation();
  const quoteEn = useValidatedField(validateQuote, initial.quoteEn);
  const [quoteUr, setQuoteUr] = useState(initial.quoteUr);
  const nameEn = useValidatedField(validateRequired, initial.nameEn);
  const [nameUr, setNameUr] = useState(initial.nameUr);
  const [cityEn, setCityEn] = useState(initial.cityEn);
  const [cityUr, setCityUr] = useState(initial.cityUr);
  const [isPublished, setIsPublished] = useState(initial.isPublished);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // Fields in the same order as `initial`; any picked photo counts as a change.
  const leaveGuard = useUnsavedChanges(
    formSnapshot([quoteEn.value, quoteUr, nameEn.value, nameUr, cityEn, cityUr, isPublished]) !==
      formSnapshot([
        initial.quoteEn,
        initial.quoteUr,
        initial.nameEn,
        initial.nameUr,
        initial.cityEn,
        initial.cityUr,
        initial.isPublished,
      ])
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = [quoteEn.validateNow(), nameEn.validateNow()];
    if (errors.some(Boolean)) {
      // The form reveals the first invalid field (revealErrorsOnSubmit).
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        quote: { en: quoteEn.value.trim(), ur: quoteUr.trim() || undefined },
        name: { en: nameEn.value.trim(), ur: nameUr.trim() || undefined },
        city: optionalText(cityEn, cityUr),
        isPublished,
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
          title={t('admin.form.section.quote')}
          description={t('admin.form.section.quoteHint')}
        >
          <FieldTextArea
            id="testimonial-quote-en"
            label={t('admin.testimonials.quoteEn')}
            hint={t('admin.testimonials.quoteHint', {
              count: quoteEn.value.trim().length,
              max: TESTIMONIAL_QUOTE_MAX_LENGTH,
            })}
            dir="ltr"
            value={quoteEn.value}
            onChange={quoteEn.onChange}
            onBlur={quoteEn.onBlur}
            error={
              quoteEn.error ? t(quoteEn.error, { max: TESTIMONIAL_QUOTE_MAX_LENGTH }) : undefined
            }
          />
          <FieldTextArea
            id="testimonial-quote-ur"
            label={t('admin.testimonials.quoteUr')}
            dir="rtl"
            value={quoteUr}
            onChange={setQuoteUr}
          />
        </FormSection>
        <FormSection
          title={t('admin.form.section.author')}
          description={t('admin.form.section.authorHint')}
        >
          <FieldInput
            id="testimonial-name-en"
            label={t('admin.testimonials.nameEn')}
            hint={t('admin.testimonials.nameHint')}
            dir="ltr"
            placeholder="Mehak"
            value={nameEn.value}
            onChange={nameEn.onChange}
            onBlur={nameEn.onBlur}
            error={nameEn.error ? t(nameEn.error) : undefined}
          />
          <FieldInput
            id="testimonial-name-ur"
            label={t('admin.testimonials.nameUr')}
            dir="rtl"
            value={nameUr}
            onChange={setNameUr}
          />
          <FieldInput
            id="testimonial-city-en"
            label={t('admin.testimonials.cityEn')}
            hint={t('admin.testimonials.cityHint')}
            dir="ltr"
            placeholder="Srinagar"
            value={cityEn}
            onChange={setCityEn}
          />
          <FieldInput
            id="testimonial-city-ur"
            label={t('admin.testimonials.cityUr')}
            dir="rtl"
            value={cityUr}
            onChange={setCityUr}
          />
        </FormSection>
        <FormSection
          title={t('admin.form.section.visibility')}
          description={t('admin.form.section.testimonialVisibilityHint')}
        >
          <div className="mb-4 md:col-span-2">
            <Toggle
              id="testimonial-published"
              checked={isPublished}
              onChange={setIsPublished}
              label={t('admin.testimonials.publishToggle')}
            />
          </div>
        </FormSection>
        <FormActions error={error} dirty={leaveGuard.dirty}>
          <Button variant="ember" loading={saving}>
            {saving ? t('admin.form.saving') : t('admin.testimonials.save')}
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
