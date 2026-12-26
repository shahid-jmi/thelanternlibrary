import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/app/components/ui';

/** The next step under "nothing matches": start the list again, unfiltered. */
export default function ClearSearchButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button variant="outline" size="sm" onClick={onClick}>
      <X aria-hidden="true" className="h-4 w-4" />
      {t('admin.empty.clearSearch')}
    </Button>
  );
}
