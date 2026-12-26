import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getErrorMessage } from '@/app/api/client';
import { getActivity } from '@/app/api/adminTools';
import { Button } from '@/app/components/ui';
import { SelectControl, fieldClass } from '@/app/components/FormField';
import RetryMessage from '@/app/components/RetryMessage';
import { BlockSkeleton } from '@/app/components/Skeletons';

/** Who changed what in the admin, newest first (kept for a year). */
export default function ActivityPanel() {
  const { t, i18n } = useTranslation();
  const [admin, setAdmin] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const activityQuery = useQuery({
    queryKey: ['admin', 'activity', admin, entityType, page],
    queryFn: () => getActivity({ admin, entityType, page }),
    placeholderData: keepPreviousData,
  });
  const data = activityQuery.data;
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const when = new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <section>
      <p className="mb-4 max-w-2xl text-sm opacity-70">{t('admin.activity.intro')}</p>
      <div className="mb-5 flex flex-wrap gap-3">
        <SelectControl
          value={admin}
          aria-label={t('admin.activity.byAdmin')}
          onChange={(event) => {
            setAdmin(event.target.value);
            setPage(1);
          }}
          className={`h-10 cursor-pointer sm:!text-sm ${fieldClass(false)}`}
        >
          <option value="">{t('admin.activity.allAdmins')}</option>
          {data?.admins.map((email) => (
            <option key={email} value={email}>
              {email}
            </option>
          ))}
        </SelectControl>
        <SelectControl
          value={entityType}
          aria-label={t('admin.activity.byType')}
          onChange={(event) => {
            setEntityType(event.target.value);
            setPage(1);
          }}
          className={`h-10 cursor-pointer sm:!text-sm ${fieldClass(false)}`}
        >
          <option value="">{t('admin.activity.allTypes')}</option>
          {data?.entityTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </SelectControl>
      </div>

      {activityQuery.isError && (
        <RetryMessage
          message={getErrorMessage(activityQuery.error)}
          onRetry={() => void activityQuery.refetch()}
          retrying={activityQuery.isFetching}
        />
      )}
      {activityQuery.isPending ? (
        <BlockSkeleton rows={5} />
      ) : data && data.entries.length === 0 ? (
        <p className="rounded-sm border border-dashed border-border px-6 py-12 text-center text-sm italic opacity-70">
          {t('admin.activity.empty')}
        </p>
      ) : (
        <ol className="divide-y divide-border rounded-sm border border-border bg-card">
          {data?.entries.map((entry) => (
            <li
              key={entry._id}
              className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:gap-4"
            >
              <span className="w-32 shrink-0 text-xs opacity-65 sm:pt-0.5">
                {when.format(new Date(entry.createdAt))}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block">
                  {entry.action}
                  {entry.entityLabel && <span className="opacity-80"> · {entry.entityLabel}</span>}
                </span>
                {entry.detail && <span className="block text-xs opacity-70">{entry.detail}</span>}
              </span>
              <span className="shrink-0 truncate text-xs opacity-65 sm:max-w-[14rem]">
                {entry.adminEmail}
              </span>
            </li>
          ))}
        </ol>
      )}

      {pageCount > 1 && (
        <div className="mt-5 flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || activityQuery.isFetching}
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
            disabled={page >= pageCount || activityQuery.isFetching}
            onClick={() => setPage((value) => value + 1)}
          >
            {t('reviews.older')}
          </Button>
        </div>
      )}
    </section>
  );
}
