import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Menu, MessageCircle, Moon, ShoppingBag, Sun, UserRound, X } from 'lucide-react';
import { useCustomer } from '@/app/auth/CustomerContext';
import { useCart } from '@/app/cart/CartContext';
import CartDrawer from '@/app/cart/CartDrawer';
import { Logo } from '@/app/components/Logo';
import GrainTexture from '@/app/components/GrainTexture';
import Bokeh from '@/app/components/Bokeh';
import Footer from '@/app/components/Footer';
import BackToTop from '@/app/components/BackToTop';
import OfflineBanner from '@/app/components/OfflineBanner';
import FreeDeliveryBanner from '@/app/components/FreeDeliveryBanner';
import { MobileProductsMenu, ProductsMenu } from '@/app/components/ProductsMenu';
import { useTheme } from '@/app/theme/ThemeContext';
import { COMING_SOON, WHATSAPP_URL } from '@/app/lib/site';

type HomeSection = 'home' | 'contact';
// "home" has no section of its own to observe — id="home" sits on the
// <main> wrapping the whole page, not just the hero — so it's the default
// state whenever the contact section isn't in view. About is its own page.
const OBSERVED_SECTIONS: Exclude<HomeSection, 'home'>[] = ['contact'];

const navLinkClass = (active: boolean) =>
  `relative text-sm transition after:absolute after:-bottom-2.5 after:left-1/2 after:h-1.5 after:w-1.5 after:-translate-x-1/2 after:rounded-full after:bg-ember after:transition-opacity after:content-[''] hover:text-ember hover:opacity-100 ${
    active ? 'text-ember opacity-100 after:opacity-100' : 'opacity-70 after:opacity-0'
  }`;

const mobileNavLinkClass = (active: boolean) =>
  `rounded-sm px-3 py-2 text-sm transition hover:bg-secondary hover:text-ember hover:opacity-100 ${
    active ? 'bg-secondary text-ember opacity-100' : 'opacity-80'
  }`;

export default function Shell({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { itemCount, openDrawer } = useCart();
  const { isSignedIn } = useCustomer();
  const [activeSection, setActiveSection] = useState<HomeSection>('home');
  const isAdmin = pathname.startsWith('/admin');
  const isHome = pathname === '/';
  const isCatalog = pathname === '/catalog';
  const isAbout = pathname === '/about';
  // The coming-soon holding page only ever renders at "/" — everywhere else
  // (admin routes) keeps the full nav/footer regardless of the flag.
  const isComingSoon = COMING_SOON && !isAdmin;

  useEffect(() => {
    if (!isHome) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        setActiveSection((visible?.target.id as HomeSection) ?? 'home');
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );

    const elements = OBSERVED_SECTIONS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => el !== null
    );
    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [isHome]);

  const setLanguage = (language: 'en' | 'ur') => {
    i18n.changeLanguage(language);
    localStorage.setItem('bookstore-lang', language);
  };

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <div className="min-h-screen relative text-foreground">
      <div className="fixed inset-0 z-0 lantern-bg" />
      {!isAdmin && <Bokeh />}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[50]"
        style={{
          background: 'radial-gradient(ellipse at center, transparent 68%, var(--vignette) 100%)',
        }}
      />
      <GrainTexture />
      <div className="relative z-10">
        <div className="sticky top-0 z-40">
          <OfflineBanner />
          {!isAdmin && !isComingSoon && <FreeDeliveryBanner />}
          <nav className="border-b border-border/80 bg-background/80 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between lg:h-20 px-3 sm:px-6 lg:px-8">
              <Link to="/" className="min-w-0" onClick={closeMenu}>
                <Logo />
              </Link>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:gap-5">
                {!isComingSoon && (
                  <>
                    <a
                      className={`hidden lg:inline ${navLinkClass(isHome && activeSection === 'home')}`}
                      href="/#home"
                      aria-current={isHome && activeSection === 'home' ? 'page' : undefined}
                    >
                      {t('nav.home')}
                    </a>
                    {/* A plain link like its neighbours; the filled pill marks the Books
                        page only while you're on it. */}
                    <Link
                      className={
                        isCatalog
                          ? 'hidden items-center rounded-full bg-ember px-3 py-1 text-sm text-ember-foreground lg:inline-flex'
                          : `hidden lg:inline ${navLinkClass(false)}`
                      }
                      to="/catalog"
                      aria-current={isCatalog ? 'page' : undefined}
                    >
                      {t('nav.catalog')}
                    </Link>
                    <ProductsMenu linkClass={navLinkClass} />
                    <Link
                      className={`hidden lg:inline ${navLinkClass(isAbout)}`}
                      to="/about"
                      aria-current={isAbout ? 'page' : undefined}
                    >
                      {t('nav.about')}
                    </Link>
                    <a
                      className={`hidden lg:inline ${navLinkClass(isHome && activeSection === 'contact')}`}
                      href="/#contact"
                      aria-current={isHome && activeSection === 'contact' ? 'page' : undefined}
                    >
                      {t('nav.contact')}
                    </a>
                  </>
                )}
                <div className="flex rounded-sm border border-border bg-card p-0.5">
                  {(['en', 'ur'] as const).map((language) => (
                    <button
                      key={language}
                      onClick={() => setLanguage(language)}
                      className={`h-8 px-2 text-xs transition sm:px-3 ${
                        i18n.language === language
                          ? 'bg-primary text-primary-foreground'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      {language === 'en' ? 'EN' : 'اردو'}
                    </button>
                  ))}
                </div>
                {/* Display settings (language, theme), then account, then cart last —
                    the far corner is where shoppers look for the cart. */}
                <button
                  onClick={toggleTheme}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border transition hover:bg-secondary sm:h-9 sm:w-9"
                  aria-label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4 text-[var(--icon-color)]" />
                  ) : (
                    <Moon className="h-4 w-4 text-[var(--icon-color)]" />
                  )}
                </button>
                {!isComingSoon && (
                  <Link
                    to={isSignedIn ? '/account' : '/account/login'}
                    onClick={closeMenu}
                    className={`relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border transition hover:bg-secondary sm:h-9 sm:w-9 ${
                      isSignedIn ? 'border-ember' : 'border-border'
                    }`}
                    aria-label={isSignedIn ? t('account.title') : t('account.signIn')}
                  >
                    <UserRound className="h-4 w-4 text-[var(--icon-color)]" />
                  </Link>
                )}
                {!isComingSoon && (
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      openDrawer();
                    }}
                    className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border transition hover:bg-secondary sm:h-9 sm:w-9"
                    aria-label={t('cart.openCart', { count: itemCount })}
                    aria-haspopup="dialog"
                  >
                    <ShoppingBag className="h-4 w-4 text-[var(--icon-color)]" />
                    {itemCount > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ember px-1 text-[10px] leading-none text-ember-foreground">
                        {itemCount > 99 ? '99+' : itemCount}
                      </span>
                    )}
                  </button>
                )}
                {!isComingSoon && (
                  <button
                    onClick={() => setIsMenuOpen((open) => !open)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border lg:hidden sm:h-9 sm:w-9"
                    aria-label={t('nav.toggleMenu')}
                    aria-expanded={isMenuOpen}
                  >
                    {isMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                  </button>
                )}
              </div>
            </div>
            {!isComingSoon && isMenuOpen && (
              <div className="border-t border-border/80 bg-background/95 px-4 py-3 lg:hidden">
                <div className="flex flex-col gap-1">
                  <a
                    className={mobileNavLinkClass(isHome && activeSection === 'home')}
                    href="/#home"
                    onClick={closeMenu}
                    aria-current={isHome && activeSection === 'home' ? 'page' : undefined}
                  >
                    {t('nav.home')}
                  </a>
                  <Link
                    className={mobileNavLinkClass(isCatalog)}
                    to="/catalog"
                    onClick={closeMenu}
                    aria-current={isCatalog ? 'page' : undefined}
                  >
                    {t('nav.catalog')}
                  </Link>
                  <MobileProductsMenu linkClass={mobileNavLinkClass} onNavigate={closeMenu} />
                  <Link
                    className={mobileNavLinkClass(isAbout)}
                    to="/about"
                    onClick={closeMenu}
                    aria-current={isAbout ? 'page' : undefined}
                  >
                    {t('nav.about')}
                  </Link>
                  <a
                    className={mobileNavLinkClass(isHome && activeSection === 'contact')}
                    href="/#contact"
                    onClick={closeMenu}
                    aria-current={isHome && activeSection === 'contact' ? 'page' : undefined}
                  >
                    {t('nav.contact')}
                  </a>
                </div>
              </div>
            )}
          </nav>
        </div>
        {children}
        {!isAdmin && !isComingSoon && <Footer />}
      </div>
      {!isAdmin && !isComingSoon && <CartDrawer />}
      {!isAdmin && (
        // One fixed stack for the floating buttons, so back-to-top always sits
        // just above WhatsApp without a hand-tuned offset. The stack ignores
        // clicks itself; only the buttons inside take them.
        <div className="pointer-events-none fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 rtl:left-5 rtl:right-auto">
          {!isComingSoon && <BackToTop />}
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            aria-label={t('common.chatOnWhatsApp')}
            className="pointer-events-auto relative flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-3.5 text-sm text-white shadow-lg transition hover:brightness-105"
          >
            <span
              aria-hidden="true"
              className="whatsapp-pulse-ring absolute inset-0 rounded-full bg-[#25D366]"
            />
            <MessageCircle className="relative h-5 w-5 shrink-0" />
            <span className="relative hidden sm:inline">{t('common.chatWithUs')}</span>
          </a>
        </div>
      )}
    </div>
  );
}
