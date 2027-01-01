import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import BooksPanel from '@/app/components/admin/BooksPanel';
import ProductsPanel from '@/app/components/admin/ProductsPanel';
import CategoriesPanel from '@/app/components/admin/CategoriesPanel';
import BookOptionsPanel from '@/app/components/admin/BookOptionsPanel';
import OrdersPanel from '@/app/components/admin/OrdersPanel';
import GalleryPanel from '@/app/components/admin/GalleryPanel';
import TestimonialsPanel from '@/app/components/admin/TestimonialsPanel';
import GatheringsPanel from '@/app/components/admin/GatheringsPanel';
import DashboardStats from '@/app/components/admin/DashboardStats';
import StockPanel from '@/app/components/admin/StockPanel';
import CustomersPanel from '@/app/components/admin/CustomersPanel';
import SettingsPanel from '@/app/components/admin/SettingsPanel';
import CouponsPanel from '@/app/components/admin/CouponsPanel';
import NewsletterPanel from '@/app/components/admin/NewsletterPanel';
import ReportsPanel from '@/app/components/admin/ReportsPanel';
import GiftCardsPanel from '@/app/components/admin/GiftCardsPanel';
import ActivityPanel from '@/app/components/admin/ActivityPanel';
import ReviewsPanel from '@/app/components/admin/ReviewsPanel';
import {
  TAB_ICONS,
  isDashboardTab,
  toneOf,
  type DashboardTab,
} from '@/app/components/admin/adminNav';

const PANELS: Record<DashboardTab, () => ReactNode> = {
  books: () => <BooksPanel />,
  products: () => <ProductsPanel />,
  categories: () => <CategoriesPanel />,
  bookOptions: () => <BookOptionsPanel />,
  orders: () => <OrdersPanel />,
  stock: () => <StockPanel />,
  customers: () => <CustomersPanel />,
  coupons: () => <CouponsPanel />,
  newsletter: () => <NewsletterPanel />,
  reports: () => <ReportsPanel />,
  giftCards: () => <GiftCardsPanel />,
  activity: () => <ActivityPanel />,
  reviews: () => <ReviewsPanel />,
  gallery: () => <GalleryPanel />,
  testimonials: () => <TestimonialsPanel />,
  gatherings: () => <GatheringsPanel />,
  settings: () => <SettingsPanel />,
};

/**
 * Admin home: the current section (picked in the sidebar, see AdminLayout)
 * with its header, the stat cards and the section's panel.
 */
export default function AdminDashboardPage() {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: DashboardTab = isDashboardTab(tabParam) ? tabParam : 'books';

  const TabIcon = TAB_ICONS[tab];
  const tabTone = toneOf(tab);
  const today = new Date().toLocaleDateString(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <>
      <header className="mb-6 flex items-center gap-4">
        {/* min-w-0: lets the date line wrap on a phone instead of pushing
            the page wider than the screen. */}
        <div className="flex min-w-0 items-center gap-4">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${tabTone.tile}`}
          >
            <TabIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            {/* Real spaces around the dot, so the line can wrap there on a
                phone ("DASHBOARD·SATURDAY," was one unbreakable word). */}
            <p className="text-xs uppercase tracking-[0.18em] opacity-65">
              {t('admin.dashboard.heading')}{' '}
              <span aria-hidden="true" className="mx-1">
                ·
              </span>{' '}
              {today}
            </p>
            <h1 className="mt-1 text-3xl leading-none tracking-[0.02em]">
              {t(`admin.dashboard.tab.${tab}`)}
            </h1>
          </div>
        </div>
      </header>

      <DashboardStats />

      {PANELS[tab]()}
    </>
  );
}
