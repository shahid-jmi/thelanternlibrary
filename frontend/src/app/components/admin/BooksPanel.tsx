import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, FileUp } from 'lucide-react';
import type { AdminBook } from '@/app/api/types';
import { useBookOptionNames } from '@/app/queries/bookOptions';
import { getErrorMessage } from '@/app/api/client';
import {
  useAdminBooks,
  useDeleteBook,
  useToggleAvailability,
  useToggleBookFeatured,
} from '@/app/queries/books';
import { formatPrice } from '@/app/lib/format';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import { useDebouncedValue } from '@/app/lib/useDebouncedValue';
import StatusMessage from '@/app/components/StatusMessage';
import {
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
import { CatalogToolbar, type CatalogStatus } from '@/app/components/admin/CatalogFilters';
import AddLink from '@/app/components/admin/AddLink';
import { TableSkeletonRows } from '@/app/components/Skeletons';
import RetryMessage from '@/app/components/RetryMessage';
import ClearSearchButton from '@/app/components/admin/ClearSearchButton';
import AdminPager from '@/app/components/admin/AdminPager';

export default function BooksPanel() {
  const { t, i18n } = useTranslation();
  const { genres, genreName } = useBookOptionNames(i18n.language);
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('');
  const [status, setStatus] = useState<CatalogStatus>('all');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);
  const { confirm, dialog } = useConfirm();

  // Search and filters run on the server, over every book; a change starts
  // again from page 1.
  const booksQuery = useAdminBooks({
    page,
    search: debouncedSearch.trim() || undefined,
    genre: genre || undefined,
    status,
  });
  const deleteBook = useDeleteBook();
  const toggleAvailability = useToggleAvailability();
  const toggleFeatured = useToggleBookFeatured();

  const books = booksQuery.data?.items ?? [];
  const total = booksQuery.data?.total ?? 0;
  const filtering = Boolean(debouncedSearch.trim() || genre || status !== 'all');
  const filterBy =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };
  const loadError = booksQuery.isError ? getErrorMessage(booksQuery.error) : '';

  const confirmedDelete = useConfirmedDelete(deleteBook, confirm, setActionError);
  const removeBook = (book: AdminBook) =>
    confirmedDelete(book._id, `${t('admin.dashboard.delete')} "${book.title.en}"?`);

  const flipAvailability = async (book: AdminBook) => {
    try {
      await toggleAvailability.mutateAsync({ id: book._id, isAvailable: !book.isAvailable });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  const flipFeatured = async (book: AdminBook) => {
    try {
      await toggleFeatured.mutateAsync({ id: book._id, isFeatured: !book.isFeatured });
      setActionError('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    }
  };

  return (
    <section>
      <CatalogToolbar
        search={search}
        onSearch={filterBy(setSearch)}
        searchPlaceholder={t('admin.dashboard.searchBooks')}
        select={{
          value: genre,
          onChange: filterBy(setGenre),
          allLabel: t('catalog.filter.allGenres'),
          label: t('book.genre'),
          options: genres.map((item) => ({ value: item.slug, label: item.name })),
        }}
        status={status}
        onStatus={filterBy(setStatus)}
        shown={total}
        total={total}
        countKey="admin.dashboard.countBooks"
        actions={
          <>
            <Link
              to="/admin/books/import"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-sm border border-border px-4 text-sm transition hover:border-ember/60 hover:text-ember sm:h-10"
            >
              <FileUp className="h-4 w-4" />
              {t('admin.import.button')}
            </Link>
            <AddLink to="/admin/books/new">{t('admin.dashboard.addBook')}</AddLink>
          </>
        }
      />

      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {loadError && (
        <RetryMessage
          message={loadError}
          onRetry={() => void booksQuery.refetch()}
          retrying={booksQuery.isFetching}
        />
      )}

      <Table>
        <TableHead>
          <tr>
            <Th>{t('admin.table.title')}</Th>
            <Th>{t('book.author')}</Th>
            <Th>{t('book.price')}</Th>
            <Th>{t('book.genre')}</Th>
            <Th>{t('admin.admins.status')}</Th>
            <Th>{t('admin.dashboard.featured')}</Th>
            <Th>{t('admin.admins.actions')}</Th>
          </tr>
        </TableHead>
        <tbody>
          {booksQuery.isPending && <TableSkeletonRows columns={7} />}
          {!booksQuery.isPending && !loadError && total === 0 && !filtering && (
            <EmptyTableRow
              colSpan={7}
              message={t('admin.books.empty')}
              action={<AddLink to="/admin/books/new">{t('admin.dashboard.addBook')}</AddLink>}
            />
          )}
          {!booksQuery.isPending && !loadError && total === 0 && filtering && (
            <EmptyTableRow
              colSpan={7}
              message={t('admin.dashboard.noResults')}
              action={
                <ClearSearchButton
                  onClick={() => {
                    setSearch('');
                    setGenre('');
                    setStatus('all');
                    setPage(1);
                  }}
                />
              }
            />
          )}
          {books.map((book) => (
            <TableRow key={book._id}>
              <Td primary>
                <Link
                  to={`/admin/books/${book._id}/edit`}
                  className="group/title flex items-center gap-3"
                >
                  <ItemThumb src={book.coverImage?.thumbUrl} icon={BookOpen} />
                  <span className="font-medium leading-snug transition group-hover/title:text-ember">
                    {book.title.en}
                  </span>
                </Link>
              </Td>
              <Td label={t('book.author')}>{book.author}</Td>
              <Td label={t('book.price')} className="tabular-nums">
                {formatPrice(book.price)}
              </Td>
              <Td label={t('book.genre')}>
                <span className="opacity-65">{genreName(book.genre)}</span>
              </Td>
              <Td label={t('admin.admins.status')}>
                <StatusToggle on={book.isAvailable} onClick={() => flipAvailability(book)}>
                  {book.isAvailable
                    ? t('admin.dashboard.available')
                    : t('admin.dashboard.unavailable')}
                </StatusToggle>
              </Td>
              <Td label={t('admin.dashboard.featured')}>
                <StarToggle
                  on={book.isFeatured}
                  onClick={() => flipFeatured(book)}
                  label={
                    book.isFeatured
                      ? t('admin.dashboard.featured')
                      : t('admin.dashboard.notFeatured')
                  }
                />
              </Td>
              <Td actions>
                <RowActions
                  editTo={`/admin/books/${book._id}/edit`}
                  onDelete={() => removeBook(book)}
                  itemName={book.title.en}
                />
              </Td>
            </TableRow>
          ))}
        </tbody>
      </Table>
      <AdminPager
        page={page}
        total={total}
        pageSize={booksQuery.data?.pageSize ?? 25}
        busy={booksQuery.isFetching}
        onPage={setPage}
      />

      {dialog}
    </section>
  );
}
