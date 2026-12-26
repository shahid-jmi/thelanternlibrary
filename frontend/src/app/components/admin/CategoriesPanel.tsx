import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import type { AdminCategory } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useAdminCategories, useDeleteCategory } from '@/app/queries/categories';
import { useAuth } from '@/app/auth/AuthContext';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import StatusMessage from '@/app/components/StatusMessage';
import {
  Badge,
  Button,
  EmptyTableRow,
  Table,
  TableHead,
  TableRow,
  Td,
  Th,
  EditLink,
} from '@/app/components/ui';
import AddLink from '@/app/components/admin/AddLink';
import SearchField from '@/app/components/admin/SearchField';
import { TableSkeletonRows } from '@/app/components/Skeletons';
import RetryMessage from '@/app/components/RetryMessage';
import ClearSearchButton from '@/app/components/admin/ClearSearchButton';

export default function CategoriesPanel() {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const { confirm, dialog } = useConfirm();

  const categoriesQuery = useAdminCategories();
  const deleteCategory = useDeleteCategory();

  const categories = categoriesQuery.data ?? [];
  const loadError = categoriesQuery.isError ? getErrorMessage(categoriesQuery.error) : '';

  const query = debouncedSearch.trim().toLowerCase();
  const filteredCategories = query
    ? categories.filter(
        (category) =>
          category.name.en.toLowerCase().includes(query) ||
          category.name.ur?.toLowerCase().includes(query)
      )
    : categories;

  const confirmedDelete = useConfirmedDelete(deleteCategory, confirm, setActionError);
  const removeCategory = (category: AdminCategory) =>
    confirmedDelete(category._id, `${t('admin.dashboard.delete')} "${category.name.en}"?`);

  return (
    <section>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t('admin.dashboard.searchCategories')}
          wide
        />
        {isSuperAdmin && (
          <AddLink to="/admin/categories/new">{t('admin.dashboard.addCategory')}</AddLink>
        )}
      </div>
      <p className="mb-6 text-sm italic opacity-70">
        {isSuperAdmin ? t('admin.categories.hint') : t('admin.categories.readOnly')}
      </p>

      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {loadError && (
        <RetryMessage
          message={loadError}
          onRetry={() => void categoriesQuery.refetch()}
          retrying={categoriesQuery.isFetching}
        />
      )}

      <Table>
        <TableHead>
          <tr>
            <Th>{t('admin.table.name')}</Th>
            <Th>{t('admin.form.slug')}</Th>
            <Th>{t('admin.form.tagline')}</Th>
            <Th>{t('admin.admins.status')}</Th>
            {isSuperAdmin && <Th>{t('admin.admins.actions')}</Th>}
          </tr>
        </TableHead>
        <tbody>
          {categoriesQuery.isPending && <TableSkeletonRows columns={isSuperAdmin ? 5 : 4} />}
          {!categoriesQuery.isPending && !loadError && categories.length === 0 && (
            <EmptyTableRow
              colSpan={isSuperAdmin ? 5 : 4}
              message={t('admin.categories.empty')}
              action={
                isSuperAdmin && (
                  <AddLink to="/admin/categories/new">{t('admin.dashboard.addCategory')}</AddLink>
                )
              }
            />
          )}
          {categories.length > 0 && filteredCategories.length === 0 && (
            <EmptyTableRow
              colSpan={isSuperAdmin ? 5 : 4}
              message={t('admin.dashboard.noResults')}
              action={<ClearSearchButton onClick={() => setSearch('')} />}
            />
          )}
          {filteredCategories.map((category) => (
            <TableRow key={category._id}>
              <Td primary>{category.name.en}</Td>
              <Td label={t('admin.form.slug')} className="font-mono text-xs">
                {category.slug}
              </Td>
              <Td label={t('admin.form.tagline')} className="italic opacity-75">
                <span className="block max-w-xs truncate">{category.tagline?.en || '—'}</span>
              </Td>
              <Td label={t('admin.admins.status')}>
                <Badge active={category.isActive}>
                  {category.isActive ? t('admin.admins.active') : t('admin.admins.inactive')}
                </Badge>
              </Td>
              {isSuperAdmin && (
                <Td actions>
                  <div className="flex gap-2">
                    <EditLink to={`/admin/categories/${category._id}/edit`} />
                    <Button
                      variant="destructive-outline"
                      size="sm"
                      onClick={() => removeCategory(category)}
                    >
                      <Trash2 className="h-4 w-4" />
                      {t('admin.dashboard.delete')}
                    </Button>
                  </div>
                </Td>
              )}
            </TableRow>
          ))}
        </tbody>
      </Table>

      {dialog}
    </section>
  );
}
