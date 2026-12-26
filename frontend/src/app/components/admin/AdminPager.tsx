import { useTranslation } from 'react-i18next';
import { Button } from '@/app/components/ui';

/**
 * Previous / next for a paged admin list, with "page 2 of 5". Shown only when
 * there is more than one page.
 */
export default function AdminPager({
  page,
  total,
  pageSize,
  busy,
  onPage,
}: {
  page: number;
  total: number;
  pageSize: number;
  busy?: boolean;
  onPage: (page: number) => void;
}) {
  const { t } = useTranslation();
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  if (pageCount <= 1) return null;
  return (
    <nav aria-label={t('admin.pager.label')} className="mt-5 flex flex-wrap items-center gap-3">
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1 || busy}
        onClick={() => onPage(page - 1)}
      >
        {t('admin.pager.previous')}
      </Button>
      <span className="text-xs opacity-65" aria-live="polite">
        {t('admin.pager.pageOf', { page, total: pageCount, count: total })}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= pageCount || busy}
        onClick={() => onPage(page + 1)}
      >
        {t('admin.pager.next')}
      </Button>
    </nav>
  );
}
