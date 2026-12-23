import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, FileUp, Plus, Search, Trash2 } from 'lucide-react';
import type { AdminBook } from '@/app/api/types';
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
import Loader from '@/app/components/Loader';
import {
  Button,
  EmptyTableRow,
  Table,
  TableHead,
  TableRow,
  Td,
  Th,
  EditLink,
  ItemThumb,
  StatusToggle,
} from '@/app/components/ui';

export default function BooksPanel() {
  const { t } = useTranslation();
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const { confirm, dialog } = useConfirm();

  const booksQuery = useAdminBooks();
  const deleteBook = useDeleteBook();
  const toggleAvailability = useToggleAvailability();
  const toggleFeatured = useToggleBookFeatured();

  const books = booksQuery.data ?? [];
  const loadError = booksQuery.isError ? getErrorMessage(booksQuery.error) : '';
  const error = actionError || loadError;

  const query = debouncedSearch.trim().toLowerCase();
  const filteredBooks = query
    ? books.filter(
        (book) =>
          book.title.en.toLowerCase().includes(query) ||
          book.title.ur?.toLowerCase().includes(query) ||
          book.author.toLowerCase().includes(query)
      )
    : books;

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
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50 rtl:left-auto rtl:right-3" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('admin.dashboard.searchBooks')}
            className="h-11 w-full sm:min-w-64 rounded-sm border border-border bg-input-background px-9 text-sm max-sm:text-[16px] outline-none transition focus:border-ember focus:ring-2 focus:ring-ember/25"
          />
        </div>
        <div className="flex gap-2">
          <Link
            to="/admin/books/import"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-sm border border-border px-4 text-sm transition hover:border-ember/60 hover:text-ember sm:h-10"
          >
            <FileUp className="h-4 w-4" />
            {t('admin.import.button')}
          </Link>
          <Link
            to="/admin/books/new"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-sm bg-primary px-5 text-sm text-primary-foreground transition hover:opacity-90 sm:h-10"
          >
            <Plus className="h-4 w-4" />
            {t('admin.dashboard.addBook')}
          </Link>
        </div>
      </div>

      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {booksQuery.isPending && <Loader label={t('common.loadingBooks')} />}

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
          {books.length > 0 && filteredBooks.length === 0 && (
            <EmptyTableRow colSpan={7} message={t('admin.dashboard.noResults')} />
          )}
          {filteredBooks.map((book) => (
            <TableRow key={book._id}>
              <Td primary>
                <div className="flex items-center gap-3">
                  <ItemThumb src={book.coverImage?.thumbUrl} icon={BookOpen} />
                  <span className="font-medium leading-snug">{book.title.en}</span>
                </div>
              </Td>
              <Td label={t('book.author')}>{book.author}</Td>
              <Td label={t('book.price')} className="tabular-nums">
                {formatPrice(book.price)}
              </Td>
              <Td label={t('book.genre')}>{t(`genre.${book.genre}`)}</Td>
              <Td label={t('admin.admins.status')}>
                <StatusToggle on={book.isAvailable} onClick={() => flipAvailability(book)}>
                  {book.isAvailable
                    ? t('admin.dashboard.available')
                    : t('admin.dashboard.unavailable')}
                </StatusToggle>
              </Td>
              <Td label={t('admin.dashboard.featured')}>
                <StatusToggle on={book.isFeatured} onTone="gold" onClick={() => flipFeatured(book)}>
                  {book.isFeatured
                    ? t('admin.dashboard.featured')
                    : t('admin.dashboard.notFeatured')}
                </StatusToggle>
              </Td>
              <Td actions>
                <div className="flex gap-2">
                  <EditLink to={`/admin/books/${book._id}/edit`} />
                  <Button variant="destructive-outline" size="sm" onClick={() => removeBook(book)}>
                    <Trash2 className="h-4 w-4" />
                    {t('admin.dashboard.delete')}
                  </Button>
                </div>
              </Td>
            </TableRow>
          ))}
        </tbody>
      </Table>

      {dialog}
    </section>
  );
}
