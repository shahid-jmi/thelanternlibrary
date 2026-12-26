import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { AuthProvider } from '@/app/auth/AuthContext';
import { ThemeProvider } from '@/app/theme/ThemeContext';
import RequireAdmin from '@/app/auth/RequireAdmin';
import Shell from '@/app/components/Shell';
import ScrollToTop from '@/app/components/ScrollToTop';
import ErrorBoundary from '@/app/components/ErrorBoundary';
import Loader from '@/app/components/Loader';
import AppToaster from '@/app/components/AppToaster';
import { toastMutationSuccess } from '@/app/lib/toast';
import HomePage from '@/app/pages/HomePage';
import NotFoundPage from '@/app/pages/NotFoundPage';
import CatalogPage from '@/app/pages/CatalogPage';
import CategoryPage from '@/app/pages/CategoryPage';
import KeepsakesPage from '@/app/pages/KeepsakesPage';
import BookDetailPage from '@/app/pages/BookDetailPage';
import ProductDetailPage from '@/app/pages/ProductDetailPage';
import { CartProvider } from '@/app/cart/CartContext';
import { WishlistProvider } from '@/app/wishlist/WishlistContext';
import { CustomerProvider } from '@/app/auth/CustomerContext';
import { CurrencyProvider } from '@/app/lib/currency';
import RequireCustomer from '@/app/auth/RequireCustomer';
import ComingSoonPage from '@/app/pages/ComingSoonPage';
import { COMING_SOON } from '@/app/lib/site';
import { loadAdminTranslations } from '@/i18n';

// Shop pages a visitor reaches later, if at all (checkout, policies, gift
// cards…), come in their own chunks so the first page loads faster. The
// browsing pages above stay in the main bundle. Once the first page has
// settled, the browser fetches these quietly, so moving on to them doesn't
// wait on the network.
const laterPages = {
  AboutPage: () => import('@/app/pages/AboutPage'),
  PolicyPage: () => import('@/app/pages/policies/PolicyPage'),
  ContactPage: () => import('@/app/pages/policies/ContactPage'),
  GuestOrderPage: () => import('@/app/pages/GuestOrderPage'),
  NewsletterUnsubscribePage: () => import('@/app/pages/NewsletterUnsubscribePage'),
  CartPage: () => import('@/app/pages/CartPage'),
  CheckoutPage: () => import('@/app/pages/CheckoutPage'),
  WishlistPage: () => import('@/app/pages/WishlistPage'),
  GiftCardsPage: () => import('@/app/pages/GiftCardsPage'),
  DeliveryAbroadPage: () => import('@/app/pages/DeliveryAbroadPage'),
};
const AboutPage = lazy(laterPages.AboutPage);
const PolicyPage = lazy(laterPages.PolicyPage);
const ContactPage = lazy(laterPages.ContactPage);
const GuestOrderPage = lazy(laterPages.GuestOrderPage);
const NewsletterUnsubscribePage = lazy(laterPages.NewsletterUnsubscribePage);
const CartPage = lazy(laterPages.CartPage);
const CheckoutPage = lazy(laterPages.CheckoutPage);
const WishlistPage = lazy(laterPages.WishlistPage);
const GiftCardsPage = lazy(laterPages.GiftCardsPage);
const DeliveryAbroadPage = lazy(laterPages.DeliveryAbroadPage);

function prefetchLaterPages() {
  for (const load of Object.values(laterPages)) void load().catch(() => undefined);
}

// Admin-only pages are lazy-loaded — a public visitor browsing the catalog
// should never have to download the admin dashboard/forms bundle. Each one
// also waits for the admin strings, which live outside the main bundle.
function adminPage<T>(load: () => Promise<T>): Promise<T> {
  return Promise.all([load(), loadAdminTranslations()]).then(([module]) => module);
}

const AdminLoginPage = lazy(() => adminPage(() => import('@/app/pages/AdminLoginPage')));
const AdminLayout = lazy(() => adminPage(() => import('@/app/components/admin/AdminLayout')));
const AdminForgotPasswordPage = lazy(() =>
  adminPage(() => import('@/app/pages/AdminForgotPasswordPage'))
);
const AdminResetPasswordPage = lazy(() =>
  adminPage(() => import('@/app/pages/AdminResetPasswordPage'))
);
const AdminChangePasswordPage = lazy(() =>
  adminPage(() => import('@/app/pages/AdminChangePasswordPage'))
);
const AdminDashboardPage = lazy(() => adminPage(() => import('@/app/pages/AdminDashboardPage')));
const AdminManagementPage = lazy(() => adminPage(() => import('@/app/pages/AdminManagementPage')));
const AdminCreateAdminPage = lazy(() =>
  adminPage(() => import('@/app/pages/AdminCreateAdminPage'))
);
const AdminBookFormPage = lazy(() => adminPage(() => import('@/app/pages/AdminBookFormPage')));
const AdminProductFormPage = lazy(() =>
  adminPage(() => import('@/app/pages/AdminProductFormPage'))
);
const AdminCategoryFormPage = lazy(() =>
  adminPage(() => import('@/app/pages/AdminCategoryFormPage'))
);
const AdminGalleryFormPage = lazy(() =>
  adminPage(() => import('@/app/pages/AdminGalleryFormPage'))
);
const AdminTestimonialFormPage = lazy(() =>
  adminPage(() => import('@/app/pages/AdminTestimonialFormPage'))
);
const AdminGatheringFormPage = lazy(() =>
  adminPage(() => import('@/app/pages/AdminGatheringFormPage'))
);
const AdminCouponFormPage = lazy(() => adminPage(() => import('@/app/pages/AdminCouponFormPage')));
const AdminBookImportPage = lazy(() => adminPage(() => import('@/app/pages/AdminBookImportPage')));
const AdminGatheringRegistrationsPage = lazy(() =>
  adminPage(() => import('@/app/pages/AdminGatheringRegistrationsPage'))
);

const accountAuth = () => import('@/app/pages/account/AccountAuthPages');
const CustomerLoginPage = lazy(() => accountAuth().then((m) => ({ default: m.CustomerLoginPage })));
const CustomerRegisterPage = lazy(() =>
  accountAuth().then((m) => ({ default: m.CustomerRegisterPage }))
);
const CustomerForgotPasswordPage = lazy(() =>
  accountAuth().then((m) => ({ default: m.CustomerForgotPasswordPage }))
);
const CustomerResetPasswordPage = lazy(() =>
  accountAuth().then((m) => ({ default: m.CustomerResetPasswordPage }))
);
const VerifyEmailPage = lazy(() => accountAuth().then((m) => ({ default: m.VerifyEmailPage })));
const FacebookCallbackPage = lazy(() => import('@/app/pages/account/FacebookCallbackPage'));
const AccountLayout = lazy(() => import('@/app/pages/account/AccountLayout'));
const AccountPage = lazy(() => import('@/app/pages/account/AccountPage'));
const AccountOrderPage = lazy(() => import('@/app/pages/account/AccountOrderPage'));

const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onSuccess: (_data, variables, _result, mutation) => toastMutationSuccess(variables, mutation),
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => {
        // Client errors (4xx) will not succeed on retry.
        if (error instanceof AxiosError && error.response && error.response.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
    },
  },
});

export default function App() {
  const { i18n } = useTranslation();

  useEffect(() => {
    // The holding page links nowhere, so there is nothing to fetch ahead.
    if (COMING_SOON) return;
    // After load and when the browser is idle; Safari has no requestIdleCallback.
    const start = () => {
      if ('requestIdleCallback' in window) window.requestIdleCallback(prefetchLaterPages);
      else setTimeout(prefetchLaterPages, 2000);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => window.removeEventListener('load', start);
  }, []);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.documentElement.dir = i18n.language === 'ur' ? 'rtl' : 'ltr';
  }, [i18n.language]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <CurrencyProvider>
          <AppToaster />
          <BrowserRouter>
            <ScrollToTop />
            <AuthProvider>
              <CustomerProvider>
                <CartProvider>
                  <WishlistProvider>
                    <Shell>
                      <ErrorBoundary>
                        <Suspense fallback={<Loader />}>
                          <Routes>
                            {COMING_SOON ? (
                              <Route path="/" element={<ComingSoonPage />} />
                            ) : (
                              <>
                                <Route path="/" element={<HomePage />} />
                                <Route path="/catalog" element={<CatalogPage />} />
                                <Route path="/about" element={<AboutPage />} />
                                <Route path="/terms" element={<PolicyPage policy="terms" />} />
                                <Route
                                  path="/privacy-policy"
                                  element={<PolicyPage policy="privacy" />}
                                />
                                <Route
                                  path="/refund-policy"
                                  element={<PolicyPage policy="refunds" />}
                                />
                                <Route
                                  path="/shipping-policy"
                                  element={<PolicyPage policy="shipping" />}
                                />
                                <Route path="/contact" element={<ContactPage />} />
                                <Route path="/order/:id" element={<GuestOrderPage />} />
                                <Route
                                  path="/newsletter/unsubscribe"
                                  element={<NewsletterUnsubscribePage />}
                                />
                                <Route
                                  path="/cart-reminders/unsubscribe"
                                  element={<NewsletterUnsubscribePage list="cartReminders" />}
                                />
                                <Route path="/keepsakes" element={<KeepsakesPage />} />
                                <Route path="/category/:slug" element={<CategoryPage />} />
                                <Route path="/book/:id" element={<BookDetailPage />} />
                                <Route path="/product/:id" element={<ProductDetailPage />} />
                                {/* Old single-book order links now go through the cart. */}
                                <Route
                                  path="/book/:id/order"
                                  element={<Navigate to="/cart" replace />}
                                />
                                <Route path="/cart" element={<CartPage />} />
                                <Route path="/checkout" element={<CheckoutPage />} />
                                <Route path="/gift-cards" element={<GiftCardsPage />} />
                                <Route path="/delivery-abroad" element={<DeliveryAbroadPage />} />
                                <Route path="/account/login" element={<CustomerLoginPage />} />
                                <Route
                                  path="/account/register"
                                  element={<CustomerRegisterPage />}
                                />
                                <Route
                                  path="/account/forgot-password"
                                  element={<CustomerForgotPasswordPage />}
                                />
                                <Route
                                  path="/account/reset-password"
                                  element={<CustomerResetPasswordPage />}
                                />
                                <Route path="/account/verify-email" element={<VerifyEmailPage />} />
                                <Route
                                  path="/account/facebook/callback"
                                  element={<FacebookCallbackPage />}
                                />
                                {/* Open to guests too: signed out, the layout adds nothing. */}
                                <Route element={<AccountLayout />}>
                                  <Route path="/wishlist" element={<WishlistPage />} />
                                </Route>
                                <Route element={<RequireCustomer />}>
                                  {/* The account rail / sidebar around both pages. */}
                                  <Route element={<AccountLayout />}>
                                    <Route path="/account" element={<AccountPage />} />
                                    <Route
                                      path="/account/orders/:id"
                                      element={<AccountOrderPage />}
                                    />
                                  </Route>
                                </Route>
                              </>
                            )}
                            <Route path="/admin" element={<AdminLoginPage />} />
                            <Route
                              path="/admin/forgot-password"
                              element={<AdminForgotPasswordPage />}
                            />
                            <Route path="/reset-password" element={<AdminResetPasswordPage />} />
                            <Route element={<RequireAdmin />}>
                              {/* Every signed-in admin page keeps the sidebar. */}
                              <Route element={<AdminLayout />}>
                                <Route
                                  path="/admin/change-password"
                                  element={<AdminChangePasswordPage />}
                                />
                                <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                                <Route path="/admin/books/new" element={<AdminBookFormPage />} />
                                <Route
                                  path="/admin/books/import"
                                  element={<AdminBookImportPage />}
                                />
                                <Route
                                  path="/admin/books/:id/edit"
                                  element={<AdminBookFormPage />}
                                />
                                <Route
                                  path="/admin/products/new"
                                  element={<AdminProductFormPage />}
                                />
                                <Route
                                  path="/admin/products/:id/edit"
                                  element={<AdminProductFormPage />}
                                />
                                <Route
                                  path="/admin/categories/new"
                                  element={<AdminCategoryFormPage />}
                                />
                                <Route
                                  path="/admin/categories/:id/edit"
                                  element={<AdminCategoryFormPage />}
                                />
                                <Route
                                  path="/admin/gallery/new"
                                  element={<AdminGalleryFormPage />}
                                />
                                <Route
                                  path="/admin/gallery/:id/edit"
                                  element={<AdminGalleryFormPage />}
                                />
                                <Route
                                  path="/admin/testimonials/new"
                                  element={<AdminTestimonialFormPage />}
                                />
                                <Route
                                  path="/admin/testimonials/:id/edit"
                                  element={<AdminTestimonialFormPage />}
                                />
                                <Route
                                  path="/admin/gatherings/new"
                                  element={<AdminGatheringFormPage />}
                                />
                                <Route
                                  path="/admin/gatherings/:id/edit"
                                  element={<AdminGatheringFormPage />}
                                />
                                <Route
                                  path="/admin/gatherings/:id/registrations"
                                  element={<AdminGatheringRegistrationsPage />}
                                />
                                <Route
                                  path="/admin/coupons/new"
                                  element={<AdminCouponFormPage />}
                                />
                                <Route
                                  path="/admin/coupons/:id/edit"
                                  element={<AdminCouponFormPage />}
                                />
                                <Route path="/admin/admins" element={<AdminManagementPage />} />
                                <Route
                                  path="/admin/admins/new"
                                  element={<AdminCreateAdminPage />}
                                />
                              </Route>
                            </Route>
                            {/* Before launch every other address leads to the holding page. */}
                            <Route
                              path="*"
                              element={COMING_SOON ? <Navigate to="/" replace /> : <NotFoundPage />}
                            />
                          </Routes>
                        </Suspense>
                      </ErrorBoundary>
                    </Shell>
                  </WishlistProvider>
                </CartProvider>
              </CustomerProvider>
            </AuthProvider>
          </BrowserRouter>
        </CurrencyProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
