import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Edit } from 'lucide-react';

/** The "Edit" action beside a row or card; pairs with Button variant="destructive-outline". */
export default function EditLink({ to }: { to: string }) {
  const { t } = useTranslation();
  return (
    <Link
      to={to}
      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-sm border border-border px-3 text-sm transition hover:border-ember/60 hover:bg-ember/5 hover:text-ember"
    >
      <Edit className="h-4 w-4" />
      {t('admin.dashboard.edit')}
    </Link>
  );
}
