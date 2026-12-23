import { useTranslation } from 'react-i18next';
import type { AuthPanelContent } from '@/app/components/AuthSplitFrame';

/** Welcome-panel copy for the admin sign-in pages (staff entrance). */
export function useAdminAuthPanel(): AuthPanelContent {
  const { t } = useTranslation();
  return {
    title: t('admin.authPanel.title'),
    points: [
      t('admin.authPanel.pointOrders'),
      t('admin.authPanel.pointCatalog'),
      t('admin.authPanel.pointContent'),
    ],
    note: t('admin.authPanel.note'),
  };
}
