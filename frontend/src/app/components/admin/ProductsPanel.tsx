import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Package, Plus } from 'lucide-react';
import type { AdminProduct } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import {
  useAdminProducts,
  useDeleteProduct,
  useToggleProductAvailability,
  useToggleProductFeatured,
} from '@/app/queries/products';
import { useAdminCategories } from '@/app/queries/categories';
import { formatPrice } from '@/app/lib/format';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import {
  Button,
  EmptyTableRow,
  Table,
  TableHead,
  TableRow,
  Td,
  Th,
  ItemThumb,
  RowActions,
  StarToggle,
  StatusToggle,
} from '@/app/components/ui';
import {
  CatalogToolbar,
  matchesStatus,
  type CatalogStatus,
} from '@/app/components/admin/CatalogFilters';

export default function ProductsPanel() {
  const { t } = useTranslation();
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<CatalogStatus>('all');
  const debouncedSearch = useDebouncedValue(search);
  const { confirm, dialog } = useConfirm();

  const productsQuery = useAdminProducts();
  const categoriesQuery = useAdminCategories();
  const deleteProduct = useDeleteProduct();
  const toggleAvailability = useToggleProductAvailability();
  const toggleFeatured = useToggleProductFeatured();

  const products = productsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const loadError =
    (productsQuery.isError ? getErrorMessage(productsQuery.error) : '') ||
    (categoriesQuery.isError ? getErrorMessage(categoriesQuery.error) : '');
  const error = actionError || loadError;

  const activeCategories = categories.filter((category) => category.isActive);

  const query = debouncedSearch.trim().toLowerCase();
  const filteredProducts = products.filter(
    (product) =>
      (!query ||
        product.name.en.toLowerCase().includes(query) ||
        product.name.ur?.toLowerCase().includes(query)) &&
      (!category || product.category._id === category) &&
      matchesStatus(product, status)
  );

  const confirmedDelete = useConfirmedDelete(deleteProduct, confirm, setActionError);
  const removeProduct = (product: AdminProduct) =>
    confirmedDelete(product._id, `${t('admin.dashboard.delete')} "${product.name.en}"?`);

  const flipAvailability = async (product: AdminProduct) => {
    try {
      await toggleAvailability.mutateAsync({
        id: product._id,
        isAvailable: !product.isAvailable,
      });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  const flipFeatured = async (product: AdminProduct) => {
    try {
      await toggleFeatured.mutateAsync({
        id: product._id,
        isFeatured: !product.isFeatured,
      });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  return (
    <section>
      <CatalogToolbar
        search={search}
        onSearch={setSearch}
        searchPlaceholder={t('admin.dashboard.searchProducts')}
        select={{
          value: category,
          onChange: setCategory,
          allLabel: t('admin.filter.allCategories'),
          label: t('admin.form.category'),
          options: categories.map((item) => ({
            value: item._id,
            label: item.tagline?.en?.trim() || item.name.en,
          })),
        }}
        status={status}
        onStatus={setStatus}
        shown={filteredProducts.length}
        total={products.length}
        countKey="admin.dashboard.countProducts"
        actions={
          activeCategories.length === 0 ? (
            <Button disabled>
              <Plus className="h-4 w-4" />
              {t('admin.dashboard.addProduct')}
            </Button>
          ) : (
            <Link
              to="/admin/products/new"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-sm bg-primary px-5 text-sm text-primary-foreground transition hover:opacity-90 sm:h-10"
            >
              <Plus className="h-4 w-4" />
              {t('admin.dashboard.addProduct')}
            </Link>
          )
        }
      />

      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {productsQuery.isPending && <Loader label={t('common.loadingProducts')} />}
      {!categoriesQuery.isPending && activeCategories.length === 0 && (
        <StatusMessage>{t('admin.products.noCategories')}</StatusMessage>
      )}

      <Table>
        <TableHead>
          <tr>
            <Th>{t('admin.table.name')}</Th>
            <Th>{t('admin.form.category')}</Th>
            <Th>{t('book.price')}</Th>
            <Th>{t('admin.admins.status')}</Th>
            <Th>{t('admin.dashboard.featured')}</Th>
            <Th>{t('admin.admins.actions')}</Th>
          </tr>
        </TableHead>
        <tbody>
          {products.length > 0 && filteredProducts.length === 0 && (
            <EmptyTableRow colSpan={6} message={t('admin.dashboard.noResults')} />
          )}
          {filteredProducts.map((product) => (
            <TableRow key={product._id}>
              <Td primary>
                <Link
                  to={`/admin/products/${product._id}/edit`}
                  className="group/title flex items-center gap-3"
                >
                  <ItemThumb src={product.coverImage?.thumbUrl} icon={Package} />
                  <span className="font-medium leading-snug transition group-hover/title:text-ember">
                    {product.name.en}
                  </span>
                </Link>
              </Td>
              <Td label={t('admin.form.category')}>
                <span className="opacity-65">
                  {product.category.tagline?.en?.trim() || product.category.name.en}
                </span>
                {!product.category.isActive && (
                  <span className="ml-2 text-xs italic opacity-65 rtl:ml-0 rtl:mr-2">
                    ({t('admin.admins.inactive')})
                  </span>
                )}
              </Td>
              <Td label={t('book.price')} className="tabular-nums">
                {formatPrice(product.price)}
              </Td>
              <Td label={t('admin.admins.status')}>
                <StatusToggle on={product.isAvailable} onClick={() => flipAvailability(product)}>
                  {product.isAvailable
                    ? t('admin.dashboard.available')
                    : t('admin.dashboard.unavailable')}
                </StatusToggle>
              </Td>
              <Td label={t('admin.dashboard.featured')}>
                <StarToggle
                  on={product.isFeatured}
                  onClick={() => flipFeatured(product)}
                  label={
                    product.isFeatured
                      ? t('admin.dashboard.featured')
                      : t('admin.dashboard.notFeatured')
                  }
                />
              </Td>
              <Td actions>
                <RowActions
                  editTo={`/admin/products/${product._id}/edit`}
                  onDelete={() => removeProduct(product)}
                  itemName={product.name.en}
                />
              </Td>
            </TableRow>
          ))}
        </tbody>
      </Table>

      {dialog}
    </section>
  );
}
