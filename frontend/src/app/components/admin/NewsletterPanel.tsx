import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/AuthContext';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Trash2 } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import {
  deleteSubscriber,
  exportSubscribersCsv,
  getSubscribers,
  type AdminSubscriber,
  type NewsletterStatus,
} from '@/app/api/newsletter';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import { cn } from '@/app/lib/cn';
import StatusMessage from '@/app/components/StatusMessage';
import { Button, EmptyTableRow, Table, TableHead, TableRow, Td, Th } from '@/app/components/ui';
import SearchField from '@/app/components/admin/SearchField';
import RetryMessage from '@/app/components/RetryMessage';
import ClearSearchButton from '@/app/components/admin/ClearSearchButton';
import { TableSkeletonRows } from '@/app/components/Skeletons';
import { usePublicSettings } from '@/app/queries/orders';
import { dashboardTabUrl } from '@/app/components/admin/adminNav';

const STATUSES: Array<NewsletterStatus | 'all'> = ['subscribed', 'unsubscribed', 'all'];

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/**
 * Everyone who asked for the newsletter. The emails are written and sent
 * from a mailing tool; this is the list (and the record of who agreed),
 * exported as CSV to import there.
 */
export default function NewsletterPanel() {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<NewsletterStatus | 'all'>('subscribed');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const { confirm, dialog } = useConfirm();
  // Switched off in Settings: the shop offers no sign-ups, but the list stays.
  const switchedOff = usePublicSettings().data?.newsletter?.enabled === false;

  const listQuery = useQuery({
    queryKey: ['admin', 'newsletter', status, debouncedSearch, page],
    queryFn: ({ signal }) =>
      getSubscribers({ status, search: debouncedSearch.trim(), page }, signal),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    meta: { toast: 'toast.subscriberRemoved' },
    mutationFn: deleteSubscriber,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'newsletter'] }),
  });
  const confirmedDelete = useConfirmedDelete(remove, confirm, setActionError);
  const download = useMutation({
    mutationFn: exportSubscribersCsv,
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const data = listQuery.data;
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const loadError = listQuery.isError ? getErrorMessage(listQuery.error) : '';

  return (
    <section>
      <p className="mb-4 max-w-2xl text-sm opacity-70">{t('admin.newsletter.intro')}</p>
      {switchedOff && (
        <p className="mb-5 max-w-2xl rounded-sm border border-gold/50 bg-gold/10 px-4 py-3 text-sm">
          {t('admin.newsletter.switchedOff')}{' '}
          <Link
            to={`${dashboardTabUrl('settings')}#settings-newsletter`}
            className="underline hover:text-ember"
          >
            {t('admin.newsletter.openSettings')}
          </Link>
        </p>
      )}

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm">
          {t('admin.newsletter.counts', {
            subscribed: data?.counts.subscribed ?? 0,
            unsubscribed: data?.counts.unsubscribed ?? 0,
          })}
        </p>
        {/* The export is the whole mailing list: super admins only. */}
        {isSuperAdmin && (
          <Button
            loading={download.isPending}
            disabled={!data?.counts.subscribed}
            onClick={() => download.mutate()}
          >
            <Download className="h-4 w-4" />
            {t('admin.newsletter.export')}
          </Button>
        )}
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div
          role="tablist"
          aria-label={t('admin.newsletter.filter')}
          className="flex flex-wrap gap-2"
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
              {t(`admin.newsletter.status.${value}`)}
            </button>
          ))}
        </div>
        <SearchField
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder={t('admin.newsletter.search')}
          className="w-full max-w-xs sm:ms-auto"
          compact
        />
      </div>

      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {loadError && (
        <RetryMessage
          message={loadError}
          onRetry={() => void listQuery.refetch()}
          retrying={listQuery.isFetching}
        />
      )}
      {listQuery.isPending ? (
        <Table>
          <tbody>
            <TableSkeletonRows columns={4} />
          </tbody>
        </Table>
      ) : (
        <Table>
          <TableHead>
            <tr>
              <Th>{t('admin.newsletter.email')}</Th>
              <Th>{t('admin.newsletter.source')}</Th>
              <Th>{t('admin.newsletter.since')}</Th>
              <Th>
                <span className="sr-only">{t('admin.dashboard.delete')}</span>
              </Th>
            </tr>
          </TableHead>
          <tbody>
            {data?.subscribers.length === 0 &&
              (debouncedSearch.trim() ? (
                <EmptyTableRow
                  colSpan={4}
                  message={t('admin.dashboard.noResults')}
                  action={<ClearSearchButton onClick={() => setSearch('')} />}
                />
              ) : (
                <EmptyTableRow colSpan={4} message={t('admin.newsletter.empty')} />
              ))}
            {data?.subscribers.map((subscriber: AdminSubscriber) => (
              <TableRow key={subscriber._id}>
                <Td primary>
                  <span className="block break-all">{subscriber.email}</span>
                  {subscriber.name && (
                    <span className="block text-xs opacity-65">{subscriber.name}</span>
                  )}
                </Td>
                <Td label={t('admin.newsletter.source')}>
                  {t(`admin.newsletter.sourceName.${subscriber.source}`)}
                </Td>
                <Td label={t('admin.newsletter.since')}>
                  {subscriber.status === 'subscribed'
                    ? formatDate(subscriber.subscribedAt)
                    : t('admin.newsletter.leftOn', {
                        date: formatDate(subscriber.unsubscribedAt ?? subscriber.subscribedAt),
                      })}
                </Td>
                <Td actions>
                  <Button
                    variant="destructive-outline"
                    size="sm"
                    onClick={() =>
                      confirmedDelete(
                        subscriber._id,
                        t('admin.newsletter.deleteConfirm', { email: subscriber.email })
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                    {t('admin.dashboard.delete')}
                  </Button>
                </Td>
              </TableRow>
            ))}
          </tbody>
        </Table>
      )}

      {pageCount > 1 && (
        <div className="mt-5 flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || listQuery.isFetching}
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
            disabled={page >= pageCount || listQuery.isFetching}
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
