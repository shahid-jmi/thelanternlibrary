import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { regionLine } from '@/app/lib/countries';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import {
  deleteAdminCustomer,
  getAdminCustomer,
  getAdminCustomers,
  type DeletedCustomer,
} from '@/app/api/customer';
import { useAuth } from '@/app/auth/AuthContext';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import { formatPrice } from '@/app/lib/format';
import { telHref } from '@/app/lib/contact';
import StatusMessage from '@/app/components/StatusMessage';
import {
  Button,
  EmptyTableRow,
  Table,
  TableHead,
  TableRow,
  Td,
  Th,
  Modal,
} from '@/app/components/ui';
import SearchField from '@/app/components/admin/SearchField';
import RetryMessage from '@/app/components/RetryMessage';
import ClearSearchButton from '@/app/components/admin/ClearSearchButton';
import { BlockSkeleton, TableSkeletonRows } from '@/app/components/Skeletons';

const formatDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

export default function CustomersPanel() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<DeletedCustomer | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const customersQuery = useQuery({
    queryKey: ['admin', 'customers', debouncedSearch, page],
    queryFn: ({ signal }) =>
      getAdminCustomers({ search: debouncedSearch.trim() || undefined, page }, signal),
    placeholderData: keepPreviousData,
  });
  const data = customersQuery.data;

  return (
    <section>
      <p className="mb-4 max-w-2xl text-sm opacity-70">{t('admin.customers.intro')}</p>
      <SearchField
        value={search}
        onChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        placeholder={t('admin.customers.search')}
        className="mb-6 max-w-md"
      />

      {deleted && (
        <StatusMessage>
          {t('admin.customers.deleted')}{' '}
          {deleted.emailed
            ? t('admin.customers.deletedEmailed')
            : t('admin.customers.deletedEmailThem')}
        </StatusMessage>
      )}
      {customersQuery.isError && (
        <RetryMessage
          message={getErrorMessage(customersQuery.error)}
          onRetry={() => void customersQuery.refetch()}
          retrying={customersQuery.isFetching}
        />
      )}
      {customersQuery.isPending ? (
        <CustomersSkeleton />
      ) : (
        <Table>
          <TableHead>
            <tr>
              <Th>{t('admin.orders.customer')}</Th>
              <Th>{t('order.phone')}</Th>
              <Th>{t('admin.customers.orders')}</Th>
              <Th>{t('admin.customers.spent')}</Th>
              <Th>{t('admin.customers.joined')}</Th>
            </tr>
          </TableHead>
          <tbody>
            {data?.customers.length === 0 &&
              (debouncedSearch.trim() ? (
                <EmptyTableRow
                  colSpan={5}
                  message={t('admin.dashboard.noResults')}
                  action={
                    <ClearSearchButton
                      onClick={() => {
                        setSearch('');
                        setPage(1);
                      }}
                    />
                  }
                />
              ) : (
                <EmptyTableRow colSpan={5} message={t('admin.customers.none')} />
              ))}
            {data?.customers.map((customer) => {
              const expanded = expandedId === customer._id;
              return (
                <Fragment key={customer._id}>
                  <TableRow>
                    <Td primary>
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : customer._id)}
                        aria-expanded={expanded}
                        className="flex items-start gap-1 text-left hover:text-ember rtl:text-right"
                      >
                        {expanded ? (
                          <ChevronUp className="mt-0.5 h-4 w-4 shrink-0" />
                        ) : (
                          <ChevronDown className="mt-0.5 h-4 w-4 shrink-0" />
                        )}
                        <span>
                          <span className="block">{customer.name}</span>
                          <span className="block text-xs opacity-65">
                            {customer.email}
                            {!customer.emailVerified && ` · ${t('admin.customers.unverified')}`}
                          </span>
                        </span>
                      </button>
                    </Td>
                    <Td label={t('order.phone')}>
                      {customer.phone ? (
                        <a href={telHref(customer.phone)} className="tap-target hover:text-ember">
                          {customer.phone}
                        </a>
                      ) : (
                        '—'
                      )}
                    </Td>
                    <Td label={t('admin.customers.orders')}>{customer.orderCount}</Td>
                    <Td label={t('admin.customers.spent')}>{formatPrice(customer.totalSpent)}</Td>
                    <Td label={t('admin.customers.joined')}>{formatDate(customer.createdAt)}</Td>
                  </TableRow>
                  {expanded && (
                    <tr className="border-b border-border/70 bg-secondary/40">
                      <td colSpan={5} className="px-4 py-4">
                        <CustomerDetail
                          id={customer._id}
                          onDeleted={(result) => {
                            setExpandedId(null);
                            setDeleted(result);
                          }}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </Table>
      )}

      {data && data.total > data.pageSize && (
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {t('admin.orders.previous')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page * data.pageSize >= data.total}
            onClick={() => setPage(page + 1)}
          >
            {t('admin.orders.next')}
          </Button>
        </div>
      )}
    </section>
  );
}

function CustomerDetail({
  id,
  onDeleted,
}: {
  id: string;
  onDeleted: (result: DeletedCustomer) => void;
}) {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const detailQuery = useQuery({
    queryKey: ['admin', 'customer', id],
    queryFn: () => getAdminCustomer(id),
  });

  if (detailQuery.isPending) return <BlockSkeleton rows={2} />;
  if (detailQuery.isError) {
    return (
      <RetryMessage
        message={getErrorMessage(detailQuery.error)}
        onRetry={() => void detailQuery.refetch()}
        retrying={detailQuery.isFetching}
      />
    );
  }
  const customer = detailQuery.data;

  return (
    <div className="grid gap-6 text-sm md:grid-cols-2">
      <div>
        <h3 className="mb-2 text-xs uppercase tracking-label opacity-65">
          {t('account.tab.addresses')}
        </h3>
        {customer.addresses.length === 0 && <p className="opacity-65">—</p>}
        <ul className="space-y-2">
          {customer.addresses.map((address) => (
            <li key={address._id}>
              {address.label && <span className="opacity-65">{address.label}: </span>}
              {address.addressLine}, {address.locality}, {address.city}, {regionLine(address)} ·{' '}
              <a href={telHref(address.phone)} className="tap-target hover:text-ember">
                {address.phone}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 opacity-65">
          {t('admin.customers.lastSignIn')}: {formatDate(customer.lastLoginAt)}
        </p>
      </div>
      <div>
        <h3 className="mb-2 text-xs uppercase tracking-label opacity-65">
          {t('admin.customers.recentOrders')}
        </h3>
        {customer.orders.length === 0 && <p className="opacity-65">—</p>}
        <ul className="space-y-1">
          {customer.orders.map((order) => (
            <li key={order._id} className="flex justify-between gap-3">
              <span>
                {order.orderNumber} · {formatDate(order.createdAt)} ·{' '}
                {t(`admin.orders.status.${order.status}`)}
              </span>
              <span>{formatPrice(order.total)}</span>
            </li>
          ))}
        </ul>
      </div>
      {isSuperAdmin && (
        <div className="border-t border-border/70 pt-4 md:col-span-2">
          <Button variant="destructive-outline" size="sm" onClick={() => setConfirming(true)}>
            {t('admin.customers.delete')}
          </Button>
          {confirming && (
            <DeleteCustomerDialog
              id={id}
              name={customer.name}
              onCancel={() => setConfirming(false)}
              onDeleted={onDeleted}
            />
          )}
        </div>
      )}
    </div>
  );
}

// Deleting is on the customer's request (privacy policy, "Deleting your
// data"), so the dialog spells out what goes and what the shop keeps.
function DeleteCustomerDialog({
  id,
  name,
  onCancel,
  onDeleted,
}: {
  id: string;
  name: string;
  onCancel: () => void;
  onDeleted: (result: DeletedCustomer) => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [deleteReviews, setDeleteReviews] = useState(false);
  const mutation = useMutation({
    mutationFn: () => deleteAdminCustomer(id, deleteReviews),
    onSuccess: async (result) => {
      queryClient.removeQueries({ queryKey: ['admin', 'customer', id] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] });
      onDeleted(result);
    },
  });

  return (
    <Modal
      labelledBy="delete-customer-title"
      onClose={mutation.isPending ? undefined : onCancel}
      className="max-w-md"
    >
      <div className="flex items-center gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
        <h2 id="delete-customer-title" className="text-lg tracking-[0.05em]">
          {t('admin.customers.deleteTitle', { name })}
        </h2>
      </div>
      <p className="mt-3 text-sm opacity-80">{t('admin.customers.deleteRemoves')}</p>
      <p className="mt-2 text-sm opacity-80">{t('admin.customers.deleteKeeps')}</p>
      <label className="mt-4 flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={deleteReviews}
          onChange={(event) => setDeleteReviews(event.target.checked)}
          className="mt-1 h-4 w-4 accent-ember"
        />
        <span>{t('admin.customers.deleteReviews')}</span>
      </label>
      <p className="mt-3 text-xs opacity-65">{t('admin.customers.deleteNewsletterNote')}</p>
      {mutation.isError && (
        <div className="mt-3">
          <StatusMessage tone="error">{getErrorMessage(mutation.error)}</StatusMessage>
        </div>
      )}
      <div className="mt-5 flex gap-3">
        <Button
          variant="destructive-outline"
          className="h-11 flex-1"
          loading={mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {t('admin.customers.deleteConfirm')}
        </Button>
        <Button variant="outline" className="h-11" disabled={mutation.isPending} onClick={onCancel}>
          {t('admin.form.cancel')}
        </Button>
      </div>
    </Modal>
  );
}

/** The customers table's shape, with placeholder rows, while it loads. */
function CustomersSkeleton() {
  const { t } = useTranslation();
  return (
    <Table>
      <TableHead>
        <tr>
          <Th>{t('admin.orders.customer')}</Th>
          <Th>{t('order.phone')}</Th>
          <Th>{t('admin.customers.orders')}</Th>
          <Th>{t('admin.customers.spent')}</Th>
          <Th>{t('admin.customers.joined')}</Th>
        </tr>
      </TableHead>
      <tbody>
        <TableSkeletonRows columns={5} />
      </tbody>
    </Table>
  );
}
