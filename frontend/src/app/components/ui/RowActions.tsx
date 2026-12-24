import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Pencil, Trash2 } from 'lucide-react';

/**
 * The quiet Edit / Delete pair at the end of a catalogue table row. Edit is a
 * plain text button and Delete a small grey bin that only turns red on hover,
 * so a full table of them doesn't outweigh the titles. The delete itself is
 * still guarded by the confirm dialog the caller opens.
 */
export default function RowActions({
  editTo,
  onDelete,
  itemName,
}: {
  editTo: string;
  onDelete: () => void;
  /** Read out with the icon-only delete button: "Delete “The Alchemist”". */
  itemName: string;
}) {
  const { t } = useTranslation();
  const deleteLabel = `${t('admin.dashboard.delete')} “${itemName}”`;
  return (
    <div className="flex items-center gap-1">
      <Link
        to={editTo}
        className="inline-flex h-[44px] shrink-0 items-center gap-1.5 rounded-sm px-3 text-sm transition hover:bg-ember/[0.07] hover:text-ember sm:h-9"
      >
        <Pencil className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
        {t('admin.dashboard.edit')}
      </Link>
      <button
        type="button"
        onClick={onDelete}
        aria-label={deleteLabel}
        title={deleteLabel}
        className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-sm opacity-50 transition hover:bg-destructive/10 hover:text-destructive hover:opacity-100 focus-visible:opacity-100 sm:h-9 sm:w-9"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
