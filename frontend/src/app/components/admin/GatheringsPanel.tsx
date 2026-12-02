import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CalendarPlus, Edit, Radio, Trash2, Users } from 'lucide-react';
import type { AdminGathering } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import {
  useAdminGatherings,
  useDeleteGathering,
  useSetGatheringLive,
} from '@/app/queries/gatherings';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import { formatEventDate } from '@/app/lib/format';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { Button } from '@/app/components/ui';

/**
 * Chai Khana gatherings. One can be live at a time: it replaces the homepage
 * "coming soon" card and takes registrations. Everything else is a draft or
 * a past evening kept for its guest list.
 */
export default function GatheringsPanel() {
  const { t, i18n } = useTranslation();
  const [actionError, setActionError] = useState('');
  const { confirm, dialog } = useConfirm();

  const gatheringsQuery = useAdminGatherings();
  const setLive = useSetGatheringLive();
  const deleteGathering = useDeleteGathering();

  const gatherings = gatheringsQuery.data ?? [];
  const live = gatherings.find((item) => item.isLive);
  const loadError = gatheringsQuery.isError ? getErrorMessage(gatheringsQuery.error) : '';
  const error = actionError || loadError;

  const confirmedDelete = useConfirmedDelete(deleteGathering, confirm, setActionError);
  const remove = (item: AdminGathering) =>
    confirmedDelete(
      item._id,
      t('admin.gatherings.confirmDelete', { title: item.title.en, count: item.registrationCount })
    );

  const toggleLive = async (item: AdminGathering) => {
    if (
      !item.isLive &&
      live &&
      !(await confirm(t('admin.gatherings.confirmSwap', { title: live.title.en })))
    ) {
      return;
    }
    try {
      await setLive.mutateAsync({ id: item._id, isLive: !item.isLive });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  return (
    <section>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm opacity-70">
          {live
            ? t('admin.gatherings.liveNow', { title: live.title.en })
            : t('admin.gatherings.noneLive')}
        </p>
        <Link
          to="/admin/gatherings/new"
          className="inline-flex h-10 items-center gap-2 rounded-sm bg-primary px-5 text-sm text-primary-foreground transition hover:opacity-90"
        >
          <CalendarPlus className="h-4 w-4" />
          {t('admin.gatherings.add')}
        </Link>
      </div>
      <p className="mb-6 text-sm italic opacity-70">{t('admin.gatherings.hint')}</p>

      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {gatheringsQuery.isPending && <Loader label={t('admin.gatherings.loading')} />}

      {!gatheringsQuery.isPending && !loadError && gatherings.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-sm border border-dashed border-border px-6 py-14 text-center">
          <CalendarPlus className="h-8 w-8 text-accent" strokeWidth={1.25} />
          <p className="max-w-sm text-sm italic opacity-70">{t('admin.gatherings.empty')}</p>
        </div>
      )}

      <ul className="space-y-4">
        {gatherings.map((item) => {
          const isPast = new Date(item.startsAt) <= new Date();
          return (
            <li
              key={item._id}
              className={`rounded-sm border bg-card p-5 ${
                item.isLive ? 'border-ember shadow-[0_0_0_1px_var(--ember)]' : 'border-border'
              }`}
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg">{item.title.en}</h3>
                    {item.isLive && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-ember px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-ember-foreground">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember-foreground" />
                        {t('admin.gatherings.live')}
                      </span>
                    )}
                    {isPast && (
                      <span className="rounded-full border border-border px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] opacity-70">
                        {t('admin.gatherings.past')}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm opacity-75">
                    {formatEventDate(item.startsAt, i18n.language)} · {item.venue.en}
                  </p>
                  <p className="mt-2 text-sm">
                    <Users className="me-1.5 inline h-4 w-4 align-[-3px] opacity-60" />
                    {item.capacity
                      ? t('admin.gatherings.seatsOf', {
                          taken: item.seatsTaken,
                          capacity: item.capacity,
                        })
                      : t('admin.gatherings.seatsNoLimit', { taken: item.seatsTaken })}
                    <span className="opacity-60">
                      {' '}
                      · {t('admin.gatherings.registrations', { count: item.registrationCount })}
                    </span>
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    variant={item.isLive ? 'outline' : 'primary'}
                    size="sm"
                    disabled={setLive.isPending}
                    onClick={() => toggleLive(item)}
                  >
                    <Radio className="h-4 w-4" />
                    {item.isLive ? t('admin.gatherings.takeOffline') : t('admin.gatherings.goLive')}
                  </Button>
                  <Link
                    to={`/admin/gatherings/${item._id}/registrations`}
                    className="inline-flex h-9 items-center gap-2 rounded-sm border border-border px-3 text-sm transition hover:bg-secondary"
                  >
                    <Users className="h-4 w-4" />
                    {t('admin.gatherings.guestList')}
                  </Link>
                  <Link
                    to={`/admin/gatherings/${item._id}/edit`}
                    className="inline-flex h-9 items-center gap-2 rounded-sm border border-border px-3 text-sm transition hover:bg-secondary"
                  >
                    <Edit className="h-4 w-4" />
                    {t('admin.dashboard.edit')}
                  </Link>
                  <Button variant="destructive-outline" size="sm" onClick={() => remove(item)}>
                    <Trash2 className="h-4 w-4" />
                    {t('admin.dashboard.delete')}
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {dialog}
    </section>
  );
}
