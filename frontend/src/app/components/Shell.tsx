import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Heart, Menu, MessageCircle, Moon, ShoppingBag, Sun, X } from 'lucide-react';
import AccountLink from '@/app/components/AccountLink';
import { useCart, useCartDrawer } from '@/app/cart/CartContext';
import CartDrawer from '@/app/cart/CartDrawer';
import { useWishlist } from '@/app/wishlist/WishlistContext';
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
import { setLanguage } from '@/i18n';

// Account pages whose main content is a form (sign-in, register, passwords),
// and the account tabs that are forms (the Orders tab is not).
const ACCOUNT_FORM_PAGES = [
  '/account/login',
  '/account/register',
  '/account/forgot-password',
  '/account/reset-password',
  '/account/verify-email',
  '/account/facebook/callback',
];
const ACCOUNT_FORM_TABS = ['addresses', 'profile', 'security'];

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
  `rounded-sm px-3 py-2.5 text-[15px] transition hover:bg-secondary hover:text-ember hover:opacity-100 ${
    active ? 'bg-secondary text-ember opacity-100' : 'opacity-80'
  }`;

export default function Shell({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const { pathname, search } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { itemCount } = useCart();
  const { openDrawer } = useCartDrawer();
  const { count: wishlistCount } = useWishlist();
  const isWishlist = pathname === '/wishlist';
  // Bump the cart icon whenever the count goes up, so the eye goes to where
  // the cart lives. Tracked during render (not in an effect) per React's
  // "storing information from previous renders" pattern.
  const [prevItemCount, setPrevItemCount] = useState(itemCount);
  const [cartBumps, setCartBumps] = useState(0);
  if (itemCount !== prevItemCount) {
    setPrevItemCount(itemCount);
    if (itemCount > prevItemCount) setCartBumps((count) => count + 1);
  }

  // Publish the sticky header's height as --header-h, so things that sit just
  // under it (the toasts) follow the banner and nav as they change size.
  const headerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--header-h', `${header.offsetHeight}px`);
    });
    observer.observe(header);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--header-h');
    };
  }, []);
  const [activeSection, setActiveSection] = useState<HomeSection>('home');
  const isAdmin = pathname.startsWith('/admin');
  const isHome = pathname === '/';
  const isCatalog = pathname === '/catalog';
  const isAbout = pathname === '/about';
  // Pages that are mostly a form: the floating WhatsApp/back-to-top buttons
  // would sit on top of their Save or submit buttons on phones.
  const isFormPage =
    pathname === '/checkout' ||
    ACCOUNT_FORM_PAGES.includes(pathname) ||
    (pathname === '/account' &&
      ACCOUNT_FORM_TABS.includes(new URLSearchParams(search).get('tab') ?? ''));
  // Pages that pin a bar to the bottom of phone screens: the buy bar on a
  // book/product page, "Add all to cart" on the wishlist, Checkout on the cart.
  const hasBottomBar =
    /^\/(book|product)\/[^/]+$/.test(pathname) || pathname === '/wishlist' || pathname === '/cart';
  // The coming-soon holding page only ever renders at "/" — everywhere else
  // (admin routes) keeps the full nav/footer regardless of the flag.
  const isComingSoon = COMING_SOON && !isAdmin;
  // Account, wishlist and cart belong to the shop: admins get their own
  // account actions in the dashboard sidebar, and the cart drawer isn't
  // mounted on admin pages.
  const showShopIcons = !isComingSoon && !isAdmin;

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

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <div className={`min-h-screen relative text-foreground ${isAdmin ? '' : 'display-headings'}`}>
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
        <div ref={headerRef} className="sticky top-0 z-40">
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
                    <Link
                      className={`hidden lg:inline ${navLinkClass(isHome && activeSection === 'home')}`}
                      to="/#home"
                      aria-current={isHome && activeSection === 'home' ? 'page' : undefined}
                    >
                      {t('nav.home')}
                    </Link>
                    <Link
                      className={`hidden lg:inline ${navLinkClass(isCatalog)}`}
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
                    <Link
                      className={`hidden lg:inline ${navLinkClass(isHome && activeSection === 'contact')}`}
                      to="/#contact"
                      aria-current={isHome && activeSection === 'contact' ? 'page' : undefined}
                    >
                      {t('nav.contact')}
                    </Link>
                  </>
                )}
                {/* Phones: language and theme move into the menu, so the bar keeps
                    just the shopping icons. (The coming-soon page has no menu.) */}
                <div
                  className={`${isComingSoon ? 'flex' : 'hidden sm:flex'} rounded-sm border border-border bg-card p-0.5`}
                >
                  {(['en', 'ur'] as const).map((language) => (
                    <button
                      key={language}
                      onClick={() => void setLanguage(language)}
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
                {/* Display settings (language, theme), then account, wishlist and cart
                    last — the far corner is where shoppers look for the cart. */}
                <button
                  onClick={toggleTheme}
                  className={`${isComingSoon ? 'inline-flex' : 'hidden sm:inline-flex'} h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border transition hover:bg-secondary sm:h-9 sm:w-9`}
                  aria-label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4 text-[var(--icon-color)]" />
                  ) : (
                    <Moon className="h-4 w-4 text-[var(--icon-color)]" />
                  )}
                </button>
                {showShopIcons && <AccountLink onNavigate={closeMenu} />}
                {showShopIcons && (
                  <Link
                    to="/wishlist"
                    onClick={closeMenu}
                    className={`relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border transition hover:bg-secondary sm:h-9 sm:w-9 ${
                      isWishlist ? 'border-ember' : 'border-border'
                    }`}
                    aria-label={t('wishlist.open', { count: wishlistCount })}
                    aria-current={isWishlist ? 'page' : undefined}
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        wishlistCount > 0 ? 'fill-current text-ember' : 'text-[var(--icon-color)]'
                      }`}
                    />
                    {wishlistCount > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ember px-1 text-[10px] leading-none text-ember-foreground">
                        {wishlistCount > 99 ? '99+' : wishlistCount}
                      </span>
                    )}
                  </Link>
                )}
                {showShopIcons && (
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
                    {/* Keyed on the bump count so the animation replays on every add. */}
                    <ShoppingBag
                      key={`icon-${cartBumps}`}
                      className={`h-4 w-4 text-[var(--icon-color)] ${cartBumps ? 'cart-bump' : ''}`}
                    />
                    {itemCount > 0 && (
                      <span
                        key={`badge-${cartBumps}`}
                        className={`absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ember px-1 text-[10px] leading-none text-ember-foreground ${cartBumps ? 'cart-badge-pop' : ''}`}
                      >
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
                  <Link
                    className={mobileNavLinkClass(isHome && activeSection === 'home')}
                    to="/#home"
                    onClick={closeMenu}
                    aria-current={isHome && activeSection === 'home' ? 'page' : undefined}
                  >
                    {t('nav.home')}
                  </Link>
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
                  <Link
                    className={mobileNavLinkClass(isHome && activeSection === 'contact')}
                    to="/#contact"
                    onClick={closeMenu}
                    aria-current={isHome && activeSection === 'contact' ? 'page' : undefined}
                  >
                    {t('nav.contact')}
                  </Link>
                </div>

                {/* Phones: the display settings taken out of the bar. */}
                <div className="mt-3 flex items-center gap-3 border-t border-border/70 pt-3 sm:hidden">
                  <div
                    role="group"
                    aria-label={t('nav.language')}
                    className="flex flex-1 rounded-sm border border-border bg-card p-0.5"
                  >
                    {(['en', 'ur'] as const).map((language) => (
                      <button
                        key={language}
                        type="button"
                        aria-pressed={i18n.language === language}
                        onClick={() => void setLanguage(language)}
                        className={`h-10 flex-1 text-sm transition ${
                          i18n.language === language
                            ? 'bg-primary text-primary-foreground'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        {language === 'en' ? 'English' : 'اردو'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="inline-flex h-11 shrink-0 items-center gap-2 rounded-sm border border-border px-3 text-sm transition hover:bg-secondary"
                  >
                    {theme === 'dark' ? (
                      <Sun aria-hidden="true" className="h-4 w-4 text-[var(--icon-color)]" />
                    ) : (
                      <Moon aria-hidden="true" className="h-4 w-4 text-[var(--icon-color)]" />
                    )}
                    {theme === 'dark' ? t('theme.lightMode') : t('theme.darkMode')}
                  </button>
                </div>
              </div>
            )}
          </nav>
        </div>
        {children}
        {!isAdmin && !isComingSoon && <Footer />}
      </div>
      {!isAdmin && !isComingSoon && <CartDrawer />}
      {/* Hidden on form pages (checkout, account forms, sign-in): their sticky
          Save / submit buttons sit in that corner on phones. */}
      {!isAdmin && !isFormPage && (
        // One fixed stack for the floating buttons, so back-to-top always sits
        // just above WhatsApp without a hand-tuned offset. The stack ignores
        // clicks itself; only the buttons inside take them.
        <div
          className={`pointer-events-none fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 rtl:left-5 rtl:right-auto ${
            hasBottomBar ? 'max-lg:hidden' : ''
          }`}
        >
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
