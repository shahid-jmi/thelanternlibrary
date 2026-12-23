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
import AboutPage from '@/app/pages/AboutPage';
import PolicyPage from '@/app/pages/policies/PolicyPage';
import ContactPage from '@/app/pages/policies/ContactPage';
import GuestOrderPage from '@/app/pages/GuestOrderPage';
import NewsletterUnsubscribePage from '@/app/pages/NewsletterUnsubscribePage';
import CategoryPage from '@/app/pages/CategoryPage';
import KeepsakesPage from '@/app/pages/KeepsakesPage';
import BookDetailPage from '@/app/pages/BookDetailPage';
import ProductDetailPage from '@/app/pages/ProductDetailPage';
import CartPage from '@/app/pages/CartPage';
import CheckoutPage from '@/app/pages/CheckoutPage';
import WishlistPage from '@/app/pages/WishlistPage';
import GiftCardsPage from '@/app/pages/GiftCardsPage';
import { CartProvider } from '@/app/cart/CartContext';
import { WishlistProvider } from '@/app/wishlist/WishlistContext';
import { CustomerProvider } from '@/app/auth/CustomerContext';
import RequireCustomer from '@/app/auth/RequireCustomer';
import ComingSoonPage from '@/app/pages/ComingSoonPage';
import { COMING_SOON } from '@/app/lib/site';

// Admin-only pages are lazy-loaded — a public visitor browsing the catalog
// should never have to download the admin dashboard/forms bundle.
const AdminLoginPage = lazy(() => import('@/app/pages/AdminLoginPage'));
const AdminLayout = lazy(() => import('@/app/components/admin/AdminLayout'));
const AdminForgotPasswordPage = lazy(() => import('@/app/pages/AdminForgotPasswordPage'));
const AdminResetPasswordPage = lazy(() => import('@/app/pages/AdminResetPasswordPage'));
const AdminChangePasswordPage = lazy(() => import('@/app/pages/AdminChangePasswordPage'));
const AdminDashboardPage = lazy(() => import('@/app/pages/AdminDashboardPage'));
const AdminManagementPage = lazy(() => import('@/app/pages/AdminManagementPage'));
const AdminCreateAdminPage = lazy(() => import('@/app/pages/AdminCreateAdminPage'));
const AdminBookFormPage = lazy(() => import('@/app/pages/AdminBookFormPage'));
const AdminProductFormPage = lazy(() => import('@/app/pages/AdminProductFormPage'));
const AdminCategoryFormPage = lazy(() => import('@/app/pages/AdminCategoryFormPage'));
const AdminGalleryFormPage = lazy(() => import('@/app/pages/AdminGalleryFormPage'));
const AdminTestimonialFormPage = lazy(() => import('@/app/pages/AdminTestimonialFormPage'));
const AdminGatheringFormPage = lazy(() => import('@/app/pages/AdminGatheringFormPage'));
const AdminCouponFormPage = lazy(() => import('@/app/pages/AdminCouponFormPage'));
const AdminBookImportPage = lazy(() => import('@/app/pages/AdminBookImportPage'));
const AdminGatheringRegistrationsPage = lazy(
  () => import('@/app/pages/AdminGatheringRegistrationsPage')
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
    document.documentElement.lang = i18n.language;
    document.documentElement.dir = i18n.language === 'ur' ? 'rtl' : 'ltr';
  }, [i18n.language]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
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
                              <Route path="/wishlist" element={<WishlistPage />} />
                              <Route path="/gift-cards" element={<GiftCardsPage />} />
                              <Route path="/account/login" element={<CustomerLoginPage />} />
                              <Route path="/account/register" element={<CustomerRegisterPage />} />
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
                              <Route path="/admin/books/import" element={<AdminBookImportPage />} />
                              <Route path="/admin/books/:id/edit" element={<AdminBookFormPage />} />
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
                              <Route path="/admin/gallery/new" element={<AdminGalleryFormPage />} />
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
                              <Route path="/admin/coupons/new" element={<AdminCouponFormPage />} />
                              <Route
                                path="/admin/coupons/:id/edit"
                                element={<AdminCouponFormPage />}
                              />
                              <Route path="/admin/admins" element={<AdminManagementPage />} />
                              <Route path="/admin/admins/new" element={<AdminCreateAdminPage />} />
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
      </ThemeProvider>
    </QueryClientProvider>
  );
}
