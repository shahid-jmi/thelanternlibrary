import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check, Eye, EyeOff, MessageSquareText, Trash2 } from 'lucide-react';
import type { AdminReview, AdminReviewStatus } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminReviews, useDeleteReview, useModerateReview } from '@/app/queries/reviews';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import Stars from '@/app/components/Stars';
import StatusMessage from '@/app/components/StatusMessage';
import { Button } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import EmptyPanel from '@/app/components/admin/EmptyPanel';
import { CardListSkeleton } from '@/app/components/Skeletons';
import RetryMessage from '@/app/components/RetryMessage';

const STATUSES: AdminReviewStatus[] = ['all', 'pending', 'visible', 'hidden'];

/**
 * Reviews customers left on books and products. They publish straight away
 * (only customers who received the item can write one); hide anything that
 * shouldn't be on the shop.
 */
export default function ReviewsPanel() {
  const { t, i18n } = useTranslation();
  // Today links here with ?status=pending.
  const [searchParams] = useSearchParams();
  const statusParam = searchParams.get('status');
  const [status, setStatus] = useState<AdminReviewStatus>(
    STATUSES.includes(statusParam as AdminReviewStatus) ? (statusParam as AdminReviewStatus) : 'all'
  );
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState('');
  const { confirm, dialog } = useConfirm();
  const reviewsQuery = useAdminReviews(status, page);
  const moderate = useModerateReview();
  const deleteReview = useDeleteReview();
  const confirmedDelete = useConfirmedDelete(deleteReview, confirm, setActionError);

  const data = reviewsQuery.data;
  const reviews = data?.reviews ?? [];
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const loadError = reviewsQuery.isError ? getErrorMessage(reviewsQuery.error) : '';
  const dateFormat = new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const approve = async (review: AdminReview) => {
    try {
      await moderate.mutateAsync({ id: review._id, isApproved: true });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  const toggle = async (review: AdminReview) => {
    try {
      await moderate.mutateAsync({ id: review._id, isHidden: !review.isHidden });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  return (
    <section>
      <p className="mb-4 text-sm italic opacity-70">{t('admin.reviews.hint')}</p>

      <div
        role="tablist"
        aria-label={t('admin.reviews.filter')}
        className="mb-6 flex flex-wrap gap-2"
      >
        {STATUSES.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={status === value}
            onClick={() => {
              setStatus(value);
              setPage(1);
            }}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm transition',
              status === value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border hover:border-ember/60'
            )}
          >
            {t(`admin.reviews.status.${value}`)}
          </button>
        ))}
      </div>

      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {loadError && (
        <RetryMessage
          message={loadError}
          onRetry={() => void reviewsQuery.refetch()}
          retrying={reviewsQuery.isFetching}
        />
      )}
      {reviewsQuery.isPending && (
        <CardListSkeleton
          label={t('admin.reviews.loading')}
          className="grid gap-4"
          cardClassName="h-12"
        />
      )}

      {!reviewsQuery.isPending && !loadError && reviews.length === 0 && (
        <EmptyPanel icon={MessageSquareText}>{t('admin.reviews.empty')}</EmptyPanel>
      )}

      <ul className="space-y-3">
        {reviews.map((review) => (
          <li
            key={review._id}
            className={cn(
              'rounded-sm border border-border bg-card p-4 sm:p-5',
              review.isHidden && 'opacity-70'
            )}
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Stars rating={review.rating} starClassName="h-3.5 w-3.5" />
              <Link
                to={`/${review.itemType}/${review.itemId}`}
                className="min-w-0 truncate text-sm hover:text-ember"
              >
                {review.itemTitle}
              </Link>
              {!review.isApproved && (
                <span className="rounded-full bg-ember px-2 py-0.5 text-[12px] uppercase tracking-[0.14em] text-ember-foreground">
                  {t('admin.reviews.pending')}
                </span>
              )}
              {review.isHidden && (
                <span className="rounded-full border border-border px-2 py-0.5 text-[12px] uppercase tracking-[0.14em]">
                  {t('admin.reviews.hidden')}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs opacity-65">
              {review.displayName} · {dateFormat.format(new Date(review.createdAt))}
            </p>
            {review.body && (
              <p className="mt-2 whitespace-pre-line text-sm leading-6 opacity-85">{review.body}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {!review.isApproved && (
                <Button size="sm" disabled={moderate.isPending} onClick={() => approve(review)}>
                  <Check className="h-4 w-4" />
                  {t('admin.reviews.approve')}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={moderate.isPending}
                onClick={() => toggle(review)}
              >
                {review.isHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                {review.isHidden ? t('admin.reviews.show') : t('admin.reviews.hide')}
              </Button>
              <Button
                variant="destructive-outline"
                size="sm"
                onClick={() => confirmedDelete(review._id, t('admin.reviews.deleteConfirm'))}
              >
                <Trash2 className="h-4 w-4" />
                {t('admin.dashboard.delete')}
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {pageCount > 1 && (
        <div className="mt-6 flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || reviewsQuery.isFetching}
            onClick={() => setPage((value) => value - 1)}
          >
            {t('reviews.newer')}
          </Button>
          <span className="text-xs opacity-65">
            {t('reviews.pageOf', { page, total: pageCount })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pageCount || reviewsQuery.isFetching}
            onClick={() => setPage((value) => value + 1)}
          >
            {t('reviews.older')}
          </Button>
        </div>
      )}
      {dialog}
    </section>
  );
}
