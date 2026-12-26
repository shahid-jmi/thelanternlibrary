import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check, Plus, Shield, Trash2 } from 'lucide-react';
import { ADMIN_ROLES, type AdminAccount, type AdminRole } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import {
  useAdmins,
  useDeleteAdmin,
  useSetAdminActive,
  useUpdateAdminRole,
} from '@/app/queries/admins';
import { useAuth } from '@/app/auth/AuthContext';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import { Table, TableHead, TableRow, Td, Th } from '@/app/components/ui';
import { SelectControl, fieldClass } from '@/app/components/FormField';
import { TableSkeletonRows } from '@/app/components/Skeletons';
import RetryMessage from '@/app/components/RetryMessage';

export default function AdminManagementPage() {
  const { t } = useTranslation();
  const { admin: currentAdmin } = useAuth();
  const [actionError, setActionError] = useState('');
  const { confirm, dialog } = useConfirm();

  const adminsQuery = useAdmins();
  const deleteAdmin = useDeleteAdmin();
  const setAdminActive = useSetAdminActive();
  const updateAdminRole = useUpdateAdminRole();

  const admins = adminsQuery.data ?? [];
  const loadError = adminsQuery.isError ? getErrorMessage(adminsQuery.error) : '';

  const confirmedDelete = useConfirmedDelete(deleteAdmin, confirm, setActionError);
  const removeAdmin = (admin: AdminAccount) =>
    confirmedDelete(admin._id, `${t('admin.admins.delete')} ${admin.email}?`);

  const toggleActive = async (admin: AdminAccount) => {
    try {
      await setAdminActive.mutateAsync({ id: admin._id, isActive: !admin.isActive });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  const changeRole = async (admin: AdminAccount, role: AdminRole) => {
    if (role === admin.role) return;
    try {
      await updateAdminRole.mutateAsync({ id: admin._id, role });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  return (
    <PageFrame>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6 text-[var(--icon-color)]" />
          <h1 className="text-4xl tracking-[0.05em]">{t('admin.admins.title')}</h1>
        </div>
        <div className="flex gap-2">
          <Link
            to="/admin/admins/new"
            className="inline-flex h-10 items-center gap-2 rounded-sm bg-primary px-4 text-sm text-primary-foreground transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            {t('admin.admins.addAdmin')}
          </Link>
        </div>
      </div>

      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {loadError && (
        <RetryMessage
          message={loadError}
          onRetry={() => void adminsQuery.refetch()}
          retrying={adminsQuery.isFetching}
        />
      )}

      <Table>
        <TableHead>
          <tr>
            <Th>{t('admin.admins.email')}</Th>
            <Th>{t('admin.admins.role')}</Th>
            <Th>{t('admin.admins.status')}</Th>
            <Th>{t('admin.admins.lastLogin')}</Th>
            <Th>{t('admin.admins.actions')}</Th>
          </tr>
        </TableHead>
        <tbody>
          {adminsQuery.isPending && <TableSkeletonRows columns={5} rows={2} />}
          {admins.map((admin) => {
            const isSelf = admin._id === currentAdmin?.sub;
            return (
              <TableRow key={admin._id}>
                <Td primary className="break-all">
                  {admin.email}
                  {isSelf && (
                    <span className="ml-2 text-xs opacity-65 rtl:ml-0 rtl:mr-2">
                      ({t('admin.admins.you')})
                    </span>
                  )}
                </Td>
                <Td label={t('admin.admins.role')}>
                  <RoleSelect
                    value={admin.role}
                    disabled={isSelf}
                    onChange={(role) => changeRole(admin, role)}
                  />
                </Td>
                <Td label={t('admin.admins.status')}>
                  <button
                    onClick={() => toggleActive(admin)}
                    disabled={isSelf}
                    className="inline-flex items-center gap-2 rounded-sm border border-border px-3 py-1.5 disabled:opacity-50"
                  >
                    {admin.isActive && <Check className="h-3.5 w-3.5" />}
                    {admin.isActive ? t('admin.admins.active') : t('admin.admins.inactive')}
                  </button>
                </Td>
                <Td label={t('admin.admins.lastLogin')}>
                  {admin.lastLoginAt
                    ? new Date(admin.lastLoginAt).toLocaleString()
                    : t('admin.admins.never')}
                </Td>
                <Td actions>
                  <button
                    onClick={() => removeAdmin(admin)}
                    disabled={isSelf}
                    className="inline-flex h-9 items-center gap-2 rounded-sm border border-border px-3 text-destructive disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    {t('admin.admins.delete')}
                  </button>
                </Td>
              </TableRow>
            );
          })}
        </tbody>
      </Table>

      {dialog}
    </PageFrame>
  );
}

export function RoleSelect({
  value,
  onChange,
  disabled,
}: {
  value: AdminRole;
  onChange: (role: AdminRole) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <SelectControl
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as AdminRole)}
      className={`h-9 cursor-pointer sm:!text-sm ${fieldClass(false)} disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {ADMIN_ROLES.map((role) => (
        <option key={role} value={role}>
          {t(`admin.admins.role.${role}`)}
        </option>
      ))}
    </SelectControl>
  );
}
