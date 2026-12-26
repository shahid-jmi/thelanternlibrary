import { useState } from 'react';
import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Download, Trash2 } from 'lucide-react';
import type { AdminGathering, AdminGatheringRegistration } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import {
  useAdminGatherings,
  useDeleteGatheringRegistration,
  useGatheringRegistrations,
} from '@/app/queries/gatherings';
import { useConfirm } from '@/app/lib/useConfirm';
import { formatEventDate } from '@/app/lib/format';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import { Button } from '@/app/components/ui';
import { Table, TableHead, TableRow, Td, Th } from '@/app/components/ui/Table';
import EmptyTableRow from '@/app/components/ui/EmptyTableRow';
import RetryMessage from '@/app/components/RetryMessage';
import { BlockSkeleton } from '@/app/components/Skeletons';

// Quote every cell so commas, quotes and newlines in notes survive.
const csvCell = (value: string | number | null) => `"${String(value ?? '').replace(/"/g, '""')}"`;

function downloadCsv(gathering: AdminGathering, registrations: AdminGatheringRegistration[]) {
  const header = ['Name', 'Phone', 'Email', 'Seats', 'Note', 'Registered at'];
  const rows = registrations.map((item) => [
    item.name,
    item.phone,
    item.email,
    item.seats,
    item.note,
    new Date(item.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
  ]);
  // BOM so Excel opens Urdu names correctly.
  const csv = '﻿' + [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `guest-list-${gathering.title.en.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function AdminGatheringRegistrationsPage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const [actionError, setActionError] = useState('');
  const { confirm, dialog } = useConfirm();

  const gatheringsQuery = useAdminGatherings();
  const registrationsQuery = useGatheringRegistrations(id);
  const deleteRegistration = useDeleteGatheringRegistration();

  const gathering = gatheringsQuery.data?.find((item) => item._id === id) ?? null;
  const registrations = registrationsQuery.data ?? [];
  const seats = registrations.reduce((sum, item) => sum + item.seats, 0);
  const loadError = registrationsQuery.isError ? getErrorMessage(registrationsQuery.error) : '';

  const remove = async (item: AdminGatheringRegistration) => {
    if (!id || !(await confirm(t('admin.gatherings.confirmRemoveGuest', { name: item.name })))) {
      return;
    }
    try {
      await deleteRegistration.mutateAsync({ id, registrationId: item._id });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  if (gatheringsQuery.isPending || registrationsQuery.isPending) {
    return (
      <PageFrame compact>
        <BlockSkeleton label={t('admin.gatherings.loading')} rows={3} />
      </PageFrame>
    );
  }

  if (!gathering) {
    return (
      <PageFrame compact>
        <StatusMessage tone="error">{t('admin.form.notFound')}</StatusMessage>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] opacity-65">
            {t('admin.gatherings.guestList')}
          </p>
          <h1 className="mt-1 text-3xl tracking-[0.02em]">{gathering.title.en}</h1>
          <p className="mt-1 text-sm opacity-70">
            {formatEventDate(gathering.startsAt, i18n.language)} · {gathering.venue.en}
          </p>
          <p className="mt-2 text-sm">
            {gathering.capacity
              ? t('admin.gatherings.seatsOf', { taken: seats, capacity: gathering.capacity })
              : t('admin.gatherings.seatsNoLimit', { taken: seats })}
            <span className="opacity-65">
              {' '}
              · {t('admin.gatherings.registrations', { count: registrations.length })}
            </span>
          </p>
        </div>
        <Button
          variant="outline"
          disabled={registrations.length === 0}
          onClick={() => downloadCsv(gathering, registrations)}
        >
          <Download className="h-4 w-4" />
          {t('admin.gatherings.exportCsv')}
        </Button>
      </div>

      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {loadError && (
        <RetryMessage
          message={loadError}
          onRetry={() => void registrationsQuery.refetch()}
          retrying={registrationsQuery.isFetching}
        />
      )}

      <Table>
        <TableHead>
          <tr>
            <Th>{t('admin.gatherings.guestName')}</Th>
            <Th>{t('admin.gatherings.guestPhone')}</Th>
            <Th>{t('admin.gatherings.guestEmail')}</Th>
            <Th>{t('admin.gatherings.guestSeats')}</Th>
            <Th>{t('admin.gatherings.guestNote')}</Th>
            <Th>{t('admin.gatherings.registeredAt')}</Th>
            <Th />
          </tr>
        </TableHead>
        <tbody>
          {registrations.length === 0 && (
            <EmptyTableRow colSpan={7} message={t('admin.gatherings.noGuests')} />
          )}
          {registrations.map((item) => (
            <TableRow key={item._id}>
              <Td primary>{item.name}</Td>
              <Td label={t('admin.gatherings.guestPhone')}>
                <a href={`tel:${item.phone.replace(/[^\d+]/g, '')}`} className="hover:text-ember">
                  {item.phone}
                </a>
              </Td>
              <Td label={t('admin.gatherings.guestEmail')}>
                {item.email ? (
                  <a href={`mailto:${item.email}`} className="break-all hover:text-ember">
                    {item.email}
                  </a>
                ) : (
                  <span className="opacity-40">—</span>
                )}
              </Td>
              <Td label={t('admin.gatherings.guestSeats')}>{item.seats}</Td>
              <Td
                label={t('admin.gatherings.guestNote')}
                className="max-w-xs whitespace-pre-wrap text-sm opacity-80 max-md:max-w-none"
              >
                {item.note ?? <span className="opacity-40">—</span>}
              </Td>
              <Td
                label={t('admin.gatherings.registeredAt')}
                className="whitespace-nowrap text-sm opacity-70"
              >
                {formatEventDate(item.createdAt, i18n.language)}
              </Td>
              <Td actions>
                <Button variant="destructive-outline" size="sm" onClick={() => remove(item)}>
                  <Trash2 className="h-4 w-4" />
                  {t('admin.gatherings.removeGuest')}
                </Button>
              </Td>
            </TableRow>
          ))}
        </tbody>
      </Table>

      {dialog}
    </PageFrame>
  );
}
