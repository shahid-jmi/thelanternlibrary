import AutumnLeaf from '@/app/components/AutumnLeaf';
import { ReviewsSkeleton } from '@/app/components/Skeletons';
import RetryMessage from '@/app/components/RetryMessage';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MessageSquareText } from 'lucide-react';
import { REVIEW_BODY_MAX_LENGTH, type ItemType, type MyReviewStatus } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useCustomer } from '@/app/auth/CustomerContext';
import {
  useDeleteMyReview,
  useItemReviews,
  useMyReviewStatus,
  useSaveMyReview,
} from '@/app/queries/reviews';
import { useConfirm } from '@/app/lib/useConfirm';
import Stars, { StarInput } from '@/app/components/Stars';
import Divider from '@/app/components/Divider';
import { FieldTextArea } from '@/app/components/FormField';
import { Button } from '@/app/components/ui';

export const REVIEWS_ANCHOR = 'reviews';

/**
 * Ratings and reviews under a book or product: the average with a star
 * breakdown, the signed-in customer's own review form (only once the item
 * has been delivered to them), and the reviews themselves, newest first.
 */
export default function ReviewsSection({
  itemType,
  itemId,
}: {
  itemType: ItemType;
  itemId: string;
}) {
  const { t, i18n } = useTranslation();
  const { isSignedIn } = useCustomer();
  const location = useLocation();
  const [page, setPage] = useState(1);
  const ref = { itemType, itemId };

  const reviewsQuery = useItemReviews(ref, page);
  const mineQuery = useMyReviewStatus(ref, isSignedIn);
  const data = reviewsQuery.data;
  const total = data?.total ?? 0;
  const pageCount = data ? Math.ceil(data.total / data.pageSize) : 0;
  const dateFormat = new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const next = encodeURIComponent(`${location.pathname}#${REVIEWS_ANCHOR}`);

  // No reviews yet and nothing this visitor can write: one quiet line, not a
  // whole empty section on every page. A buyer who can review gets the full
  // section with its form.
  const mine = mineQuery.data;
  const canWrite = isSignedIn && !!mine && (mine.canReview || !!mine.review);
  if (reviewsQuery.isPending || (isSignedIn && mineQuery.isPending)) return <ReviewsSkeleton />;
  if (total === 0 && !reviewsQuery.isError && !canWrite) {
    return (
      <section
        id={REVIEWS_ANCHOR}
        aria-label={t('reviews.title')}
        className="mt-10 scroll-mt-24 border-t border-border pt-6"
      >
        <p className="text-sm opacity-75">
          {t('reviews.none')}{' '}
          {isSignedIn ? (
            t('reviews.afterDelivery')
          ) : (
            <>
              <Link to={`/account/login?next=${next}`} className="text-ember hover:opacity-80">
                {t('reviews.signIn')}
              </Link>{' '}
              {t('reviews.signInHint')}
            </>
          )}
        </p>
      </section>
    );
  }

  return (
    <section id={REVIEWS_ANCHOR} aria-labelledby="reviews-heading" className="mt-10 scroll-mt-24">
      <Divider />
      <h2 id="reviews-heading" className="mb-6 text-2xl tracking-tight sm:text-3xl">
        {t('reviews.title')}
      </h2>

      <div className="grid gap-8 lg:grid-cols-[minmax(220px,300px)_1fr] lg:gap-12">
        <div className="space-y-6">
          {total > 0 && data ? (
            <div>
              <p className="flex items-baseline gap-3">
                <span className="text-4xl tracking-tight">{data.average.toFixed(1)}</span>
                <Stars rating={data.average} />
              </p>
              <p className="mt-1 text-sm opacity-70">{t('reviews.count', { count: total })}</p>
              <ul className="mt-4 space-y-1.5" aria-label={t('reviews.breakdown')}>
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = data.distribution[star - 1];
                  return (
                    <li key={star} className="flex items-center gap-2 text-xs">
                      <span className="w-8 shrink-0 opacity-75">{star}★</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                        <span
                          className="block h-full rounded-full bg-gold"
                          style={{ width: `${(count / total) * 100}%` }}
                        />
                      </span>
                      <span className="w-6 shrink-0 text-end opacity-70">{count}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            !reviewsQuery.isPending && (
              <p className="flex items-center gap-2 text-sm italic opacity-70">
                <MessageSquareText className="h-4 w-4 shrink-0" />
                {t('reviews.none')}
              </p>
            )
          )}

          {!isSignedIn ? (
            <p className="text-sm opacity-75">
              <Link to={`/account/login?next=${next}`} className="text-ember hover:opacity-80">
                {t('reviews.signIn')}
              </Link>{' '}
              {t('reviews.signInHint')}
            </p>
          ) : mineQuery.data ? (
            <MyReview
              key={mineQuery.data.review?.updatedAt ?? 'new'}
              itemType={itemType}
              itemId={itemId}
              status={mineQuery.data}
            />
          ) : null}
        </div>

        <div>
          {reviewsQuery.isError && (
            <RetryMessage
              message={getErrorMessage(reviewsQuery.error)}
              retrying={reviewsQuery.isFetching}
              onRetry={() => void reviewsQuery.refetch()}
            />
          )}
          <ul className="divide-y divide-border">
            {data?.reviews.map((review) => (
              <li key={review._id} className="py-5 first:pt-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Stars rating={review.rating} starClassName="h-3.5 w-3.5" />
                  <span className="text-sm">{review.displayName}</span>
                  <span className="text-xs opacity-70">
                    {t('reviews.verified')} · {dateFormat.format(new Date(review.createdAt))}
                  </span>
                </div>
                {review.body && (
                  <p className="mt-2 whitespace-pre-line leading-7 opacity-85">{review.body}</p>
                )}
              </li>
            ))}
          </ul>
          {pageCount > 1 && (
            <div className="mt-4 flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || reviewsQuery.isFetching}
                onClick={() => setPage((value) => value - 1)}
              >
                {t('reviews.newer')}
              </Button>
              <span className="text-xs opacity-70">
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
        </div>
      </div>
    </section>
  );
}

/** The signed-in customer's review: a form once they've received the item. */
function MyReview({
  itemType,
  itemId,
  status,
}: {
  itemType: ItemType;
  itemId: string;
  status: MyReviewStatus;
}) {
  const { t } = useTranslation();
  const existing = status.review;
  const [editing, setEditing] = useState(!existing);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [body, setBody] = useState(existing?.body ?? '');
  const [error, setError] = useState('');
  const save = useSaveMyReview();
  const remove = useDeleteMyReview();
  const { confirm, dialog } = useConfirm();

  if (!status.canReview && !existing) {
    return <p className="text-sm italic opacity-70">{t('reviews.afterDelivery')}</p>;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (rating === 0) {
      setError(t('reviews.ratingRequired'));
      return;
    }
    setError('');
    try {
      await save.mutateAsync({ itemType, itemId, rating, body: body.trim() });
      setEditing(false);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  const deleteReview = async () => {
    if (!existing || !(await confirm(t('reviews.deleteConfirm')))) return;
    try {
      await remove.mutateAsync(existing._id);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  if (existing && !editing) {
    return (
      <div className="rounded-sm border border-border bg-card/60 p-4 text-sm">
        <p className="mb-2 text-xs uppercase tracking-label opacity-70">{t('reviews.yours')}</p>
        <Stars rating={existing.rating} />
        {existing.body && <p className="mt-2 whitespace-pre-line opacity-85">{existing.body}</p>}
        {existing.isHidden ? (
          <p className="mt-2 text-xs italic text-destructive">{t('reviews.hiddenByShop')}</p>
        ) : (
          !existing.isApproved && (
            <p className="mt-2 text-xs italic opacity-70">{t('reviews.awaitingApproval')}</p>
          )
        )}
        <div className="mt-3 flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            {t('reviews.edit')}
          </Button>
          <Button
            variant="destructive-outline"
            size="sm"
            loading={remove.isPending}
            onClick={deleteReview}
          >
            {t('reviews.delete')}
          </Button>
        </div>
        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
        {dialog}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-sm border border-border bg-card/60 p-4">
      <p className="mb-2 flex items-center gap-2 text-sm">
        <AutumnLeaf className="h-5 w-5 -rotate-[18deg]" />
        {existing ? t('reviews.editTitle') : t('reviews.writeTitle')}
      </p>
      <StarInput name={`rating-${itemId}`} value={rating} onChange={setRating} />
      <div className="mt-3">
        <FieldTextArea
          id={`review-body-${itemId}`}
          label={t('reviews.bodyLabel')}
          hint={t('reviews.bodyHint', { count: body.trim().length, max: REVIEW_BODY_MAX_LENGTH })}
          value={body}
          onChange={(value) => setBody(value.slice(0, REVIEW_BODY_MAX_LENGTH))}
        />
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <Button variant="ember" type="submit" size="sm" loading={save.isPending}>
          {t('reviews.submit')}
        </Button>
        {existing && (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>
            {t('admin.form.cancel')}
          </Button>
        )}
      </div>
    </form>
  );
}
