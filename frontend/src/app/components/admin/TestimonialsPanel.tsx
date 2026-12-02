import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Edit, Eye, EyeOff, MessageSquareQuote, Plus, Trash2 } from 'lucide-react';
import { TESTIMONIALS_MIN_TO_SHOW, type AdminTestimonial } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import {
  useAdminTestimonials,
  useDeleteTestimonial,
  useSaveTestimonial,
} from '@/app/queries/testimonials';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { Button } from '@/app/components/ui';

/**
 * Reader notes for the homepage "From Our Readers" section. Drafts stay
 * hidden; the section itself only appears once enough notes are published.
 */
export default function TestimonialsPanel() {
  const { t } = useTranslation();
  const [actionError, setActionError] = useState('');
  const { confirm, dialog } = useConfirm();

  const testimonialsQuery = useAdminTestimonials();
  const deleteTestimonial = useDeleteTestimonial();
  const saveTestimonial = useSaveTestimonial();

  const testimonials = testimonialsQuery.data ?? [];
  const publishedCount = testimonials.filter((item) => item.isPublished).length;
  const loadError = testimonialsQuery.isError ? getErrorMessage(testimonialsQuery.error) : '';
  const error = actionError || loadError;

  const confirmedDelete = useConfirmedDelete(deleteTestimonial, confirm, setActionError);
  const remove = (item: AdminTestimonial) =>
    confirmedDelete(item._id, `${t('admin.dashboard.delete')} "${item.name.en}"?`);

  const togglePublished = async (item: AdminTestimonial) => {
    try {
      await saveTestimonial.mutateAsync({
        id: item._id,
        payload: {
          quote: item.quote,
          name: item.name,
          city: item.city ?? undefined,
          isPublished: !item.isPublished,
        },
      });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  return (
    <section>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm opacity-70">
          {t('admin.testimonials.count', {
            published: publishedCount,
            drafts: testimonials.length - publishedCount,
          })}
        </p>
        <Link
          to="/admin/testimonials/new"
          className="inline-flex h-10 items-center gap-2 rounded-sm bg-primary px-5 text-sm text-primary-foreground transition hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          {t('admin.testimonials.add')}
        </Link>
      </div>
      <p className="mb-6 text-sm italic opacity-70">
        {publishedCount < TESTIMONIALS_MIN_TO_SHOW
          ? t('admin.testimonials.hiddenHint', { min: TESTIMONIALS_MIN_TO_SHOW })
          : t('admin.testimonials.hint')}
      </p>

      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {testimonialsQuery.isPending && <Loader label={t('admin.testimonials.loading')} />}

      {!testimonialsQuery.isPending && !loadError && testimonials.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-sm border border-dashed border-border px-6 py-14 text-center">
          <MessageSquareQuote className="h-8 w-8 text-accent" strokeWidth={1.25} />
          <p className="max-w-sm text-sm italic opacity-70">{t('admin.testimonials.empty')}</p>
        </div>
      )}

      <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {testimonials.map((item) => (
          <li
            key={item._id}
            className={`flex flex-col rounded-sm border border-border bg-card p-5 ${
              item.isPublished ? '' : 'opacity-70'
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="truncate">
                {item.name.en}
                {item.city && <span className="italic opacity-60"> · {item.city.en}</span>}
              </p>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] ${
                  item.isPublished
                    ? 'bg-ember text-ember-foreground'
                    : 'border border-border opacity-80'
                }`}
              >
                {item.isPublished
                  ? t('admin.testimonials.published')
                  : t('admin.testimonials.draft')}
              </span>
            </div>
            <blockquote className="line-clamp-4 flex-1 italic leading-7 opacity-85">
              “{item.quote.en}”
            </blockquote>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to={`/admin/testimonials/${item._id}/edit`}
                className="inline-flex h-9 items-center gap-2 rounded-sm border border-border px-3 text-sm transition hover:bg-secondary"
              >
                <Edit className="h-4 w-4" />
                {t('admin.dashboard.edit')}
              </Link>
              <Button
                variant="outline"
                size="sm"
                disabled={saveTestimonial.isPending}
                onClick={() => togglePublished(item)}
              >
                {item.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {item.isPublished
                  ? t('admin.testimonials.unpublish')
                  : t('admin.testimonials.publish')}
              </Button>
              <Button variant="destructive-outline" size="sm" onClick={() => remove(item)}>
                <Trash2 className="h-4 w-4" />
                {t('admin.dashboard.delete')}
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {dialog}
    </section>
  );
}
