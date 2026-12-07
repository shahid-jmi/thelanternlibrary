import { useTranslation } from 'react-i18next';
import { Boxes, ClipboardList, MessageSquareQuote } from 'lucide-react';
import type { AuthPanelContent } from '@/app/components/AuthSplitFrame';

/** Welcome-panel copy for the admin sign-in pages (staff entrance). */
export function useAdminAuthPanel(): AuthPanelContent {
  const { t } = useTranslation();
  return {
    eyebrow: t('admin.authPanel.eyebrow'),
    title: t('admin.authPanel.title'),
    points: [
      { icon: ClipboardList, text: t('admin.authPanel.pointOrders') },
      { icon: Boxes, text: t('admin.authPanel.pointCatalog') },
      { icon: MessageSquareQuote, text: t('admin.authPanel.pointContent') },
    ],
    note: t('admin.authPanel.note'),
  };
}
