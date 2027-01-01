import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import type { AdminBookOption, BookOptionKind } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import {
  useAdminBookOptions,
  useDeleteBookOption,
  useSaveBookOption,
} from '@/app/queries/bookOptions';
import { useAuth } from '@/app/auth/AuthContext';
import { useConfirm } from '@/app/lib/useConfirm';
import { useConfirmedDelete } from '@/app/lib/useConfirmedDelete';
import { validateRequired, validateSlug } from '@/app/lib/validation';
import StatusMessage from '@/app/components/StatusMessage';
import RetryMessage from '@/app/components/RetryMessage';
import { TableSkeletonRows } from '@/app/components/Skeletons';
import { FieldInput } from '@/app/components/FormField';
import {
  Badge,
  Button,
  EmptyTableRow,
  Modal,
  Table,
  TableHead,
  TableRow,
  Td,
  Th,
  Toggle,
} from '@/app/components/ui';

/** "Sufi Poetry" → "sufi-poetry": the suggested web address for a new entry. */
const toSlug = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');

type Editing = { kind: BookOptionKind; option: AdminBookOption | null };

/**
 * Genres & languages: the two lists a book's genre and language are picked
 * from. Each entry's web address is what books store, so it is fixed once
 * added; the names, the order and whether it's on show can change. An entry
 * can be deleted only once no book has it (hiding it works any time).
 */
export default function BookOptionsPanel() {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const optionsQuery = useAdminBookOptions();
  const deleteOption = useDeleteBookOption();
  const { confirm, dialog } = useConfirm();
  const [actionError, setActionError] = useState('');
  const [editing, setEditing] = useState<Editing | null>(null);

  const loadError = optionsQuery.isError ? getErrorMessage(optionsQuery.error) : '';
  const confirmedDelete = useConfirmedDelete(deleteOption, confirm, setActionError);

  const section = (kind: BookOptionKind) => {
    const options = kind === 'genre' ? optionsQuery.data?.genres : optionsQuery.data?.languages;
    const columns = isSuperAdmin ? 5 : 4;
    return (
      <section key={kind} className="mb-10">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg tracking-[0.05em]">{t(`admin.bookOptions.${kind}s`)}</h2>
          {isSuperAdmin && (
            <Button size="sm" onClick={() => setEditing({ kind, option: null })}>
              <Plus className="h-4 w-4" />
              {t(`admin.bookOptions.add.${kind}`)}
            </Button>
          )}
        </div>
        <Table>
          <TableHead>
            <tr>
              <Th>{t('admin.table.name')}</Th>
              <Th>{t('admin.form.slug')}</Th>
              <Th>{t('admin.bookOptions.books')}</Th>
              <Th>{t('admin.admins.status')}</Th>
              {isSuperAdmin && <Th>{t('admin.admins.actions')}</Th>}
            </tr>
          </TableHead>
          <tbody>
            {optionsQuery.isPending && <TableSkeletonRows columns={columns} />}
            {options?.length === 0 && (
              <EmptyTableRow colSpan={columns} message={t('admin.bookOptions.empty')} />
            )}
            {options?.map((option) => (
              <TableRow key={option._id}>
                <Td primary>
                  {option.name.en}
                  {option.name.ur && (
                    <span className="ms-2 opacity-60" dir="rtl" lang="ur">
                      {option.name.ur}
                    </span>
                  )}
                </Td>
                <Td label={t('admin.form.slug')} className="font-mono text-xs">
                  {option.slug}
                </Td>
                <Td label={t('admin.bookOptions.books')}>{option.bookCount}</Td>
                <Td label={t('admin.admins.status')}>
                  <Badge active={option.isActive}>
                    {option.isActive ? t('admin.bookOptions.shown') : t('admin.bookOptions.hidden')}
                  </Badge>
                </Td>
                {isSuperAdmin && (
                  <Td actions>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditing({ kind, option })}
                      >
                        {t('admin.dashboard.edit')}
                      </Button>
                      {/* Only entries no book has can go; the others can be hidden. */}
                      {option.bookCount === 0 && (
                        <Button
                          variant="destructive-outline"
                          size="sm"
                          onClick={() =>
                            confirmedDelete(
                              option._id,
                              `${t('admin.dashboard.delete')} "${option.name.en}"?`
                            )
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                          {t('admin.dashboard.delete')}
                        </Button>
                      )}
                    </div>
                  </Td>
                )}
              </TableRow>
            ))}
          </tbody>
        </Table>
      </section>
    );
  };

  return (
    <section>
      <p className="mb-6 text-sm italic opacity-70">
        {isSuperAdmin ? t('admin.bookOptions.hint') : t('admin.bookOptions.readOnly')}
      </p>
      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      {loadError && (
        <RetryMessage
          message={loadError}
          onRetry={() => void optionsQuery.refetch()}
          retrying={optionsQuery.isFetching}
        />
      )}
      {section('genre')}
      {section('language')}
      {editing && (
        <BookOptionDialog
          key={editing.option?._id ?? `new-${editing.kind}`}
          kind={editing.kind}
          option={editing.option}
          onClose={() => setEditing(null)}
        />
      )}
      {dialog}
    </section>
  );
}

function BookOptionDialog({
  kind,
  option,
  onClose,
}: {
  kind: BookOptionKind;
  option: AdminBookOption | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveBookOption();
  const [nameEn, setNameEn] = useState(option?.name.en ?? '');
  const [nameUr, setNameUr] = useState(option?.name.ur ?? '');
  const [slug, setSlug] = useState(option?.slug ?? '');
  // The address follows the English name until it's typed in by hand.
  const [slugEdited, setSlugEdited] = useState(false);
  const [sortOrder, setSortOrder] = useState(option ? String(option.sortOrder) : '');
  const [isActive, setIsActive] = useState(option?.isActive ?? true);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const nameError = validateRequired(nameEn);
  const slugError = option ? undefined : validateSlug(slug);
  const sortOrderError =
    sortOrder.trim() && !/^\d{1,4}$/.test(sortOrder.trim())
      ? 'admin.bookOptions.positionInvalid'
      : undefined;
  const title = t(`admin.bookOptions.${option ? 'edit' : 'add'}.${kind}`);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (nameError || slugError || sortOrderError) return;
    const payload = {
      name: { en: nameEn.trim(), ...(nameUr.trim() ? { ur: nameUr.trim() } : {}) },
      isActive,
      ...(sortOrder.trim() ? { sortOrder: Number(sortOrder) } : {}),
    };
    try {
      await save.mutateAsync(
        option ? { id: option._id, payload } : { payload: { ...payload, kind, slug: slug.trim() } }
      );
      onClose();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  return (
    <Modal label={title} onClose={save.isPending ? undefined : onClose} className="max-w-md">
      <form onSubmit={onSubmit} noValidate>
        <h2 className="text-lg tracking-[0.05em]">{title}</h2>
        <div className="mt-4 space-y-4">
          {error && <StatusMessage tone="error">{error}</StatusMessage>}
          <FieldInput
            id="book-option-name-en"
            label={t('admin.form.nameEn')}
            value={nameEn}
            maxLength={60}
            onChange={(value) => {
              setNameEn(value);
              if (!option && !slugEdited) setSlug(toSlug(value));
            }}
            error={submitted && nameError ? t(nameError) : undefined}
          />
          <FieldInput
            id="book-option-name-ur"
            label={t('admin.form.nameUr')}
            value={nameUr}
            maxLength={60}
            dir="rtl"
            onChange={setNameUr}
          />
          {option ? (
            <p className="text-sm">
              <span className="opacity-70">{t('admin.form.slug')}: </span>
              <span className="font-mono text-xs">{option.slug}</span>
              <span className="mt-1 block text-xs italic opacity-60">
                {t('admin.bookOptions.slugFixed')}
              </span>
            </p>
          ) : (
            <FieldInput
              id="book-option-slug"
              label={t('admin.form.slug')}
              hint={t('admin.bookOptions.slugHint')}
              value={slug}
              maxLength={40}
              autoCapitalize="none"
              onChange={(value) => {
                setSlug(value);
                setSlugEdited(true);
              }}
              error={submitted && slugError ? t(slugError) : undefined}
            />
          )}
          <FieldInput
            id="book-option-position"
            label={t('admin.bookOptions.position')}
            hint={t('admin.bookOptions.positionHint')}
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={sortOrder}
            onChange={setSortOrder}
            error={submitted && sortOrderError ? t(sortOrderError) : undefined}
          />
          <Toggle
            id="book-option-active"
            checked={isActive}
            onChange={setIsActive}
            label={t('admin.bookOptions.shownToggle')}
            description={t('admin.bookOptions.shownToggleHint')}
          />
        </div>
        <div className="mt-5 flex gap-3">
          <Button type="submit" className="flex-1" loading={save.isPending}>
            {t('admin.bookOptions.save')}
          </Button>
          <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
            {t('admin.form.cancel')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
