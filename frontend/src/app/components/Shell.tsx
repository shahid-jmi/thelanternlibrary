import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Heart, Menu, MessageCircle, Moon, ShoppingBag, Sun, X } from 'lucide-react';
import AccountLink from '@/app/components/AccountLink';
import { useCart, useCartDrawer } from '@/app/cart/CartContext';
import CartDrawer from '@/app/cart/CartDrawer';
import { Logo } from '@/app/components/Logo';
import GrainTexture from '@/app/components/GrainTexture';
import Bokeh from '@/app/components/Bokeh';
import Footer from '@/app/components/Footer';
import { useWishlist } from '@/app/wishlist/WishlistContext';
import BackToTop from '@/app/components/BackToTop';
import OfflineBanner from '@/app/components/OfflineBanner';
import AnnouncementBar from '@/app/components/AnnouncementBar';
import CurrencySelect from '@/app/components/CurrencySelect';
import HoverLabel from '@/app/components/HoverLabel';
import { useCurrency } from '@/app/lib/currency';
import { MobileProductsMenu, ProductsMenu } from '@/app/components/ProductsMenu';
import { useTheme } from '@/app/theme/ThemeContext';
import { COMING_SOON, WHATSAPP_URL } from '@/app/lib/site';
import { setLanguage } from '@/i18n';
import { useTrackLastShelf } from '@/app/lib/lastShelf';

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

// A gold hairline under the link, drawn out from the centre on hover and kept
// under the page you're on.
const navLinkClass = (active: boolean) =>
  `relative py-1 text-[17px] tracking-[0.01em] xl:text-lg transition after:pointer-events-none after:absolute after:inset-x-0 after:-bottom-1 after:h-px after:origin-center after:bg-gold after:transition-transform after:duration-300 after:content-[''] hover:text-ember hover:opacity-100 hover:after:scale-x-100 motion-reduce:after:transition-none ${
    active ? 'text-ember opacity-100 after:scale-x-100' : 'opacity-80 after:scale-x-0'
  }`;

const mobileNavLinkClass = (active: boolean) =>
  `rounded-sm px-3 py-2.5 text-sm transition hover:bg-secondary hover:text-ember hover:opacity-100 ${
    active ? 'bg-secondary text-ember opacity-100' : 'opacity-80'
  }`;

export default function Shell({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const { pathname, search } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  useTrackLastShelf();
  const { itemCount } = useCart();
  const { openDrawer } = useCartDrawer();
  const { count: wishlistCount } = useWishlist();
  const { enabled: currencyShown } = useCurrency();
  // Bump the cart icon whenever the count goes up, so the eye goes to where
  // the cart lives. Tracked during render (not in an effect) per React's
  // "storing information from previous renders" pattern.
  const [prevItemCount, setPrevItemCount] = useState(itemCount);
  const [cartBumps, setCartBumps] = useState(0);
  if (itemCount !== prevItemCount) {
    setPrevItemCount(itemCount);
    if (itemCount > prevItemCount) setCartBumps((count) => count + 1);
  }

  // Publish the sticky header's height as --header-h, so things that stick
  // just under it (filter bars) follow the nav as it changes size. Also its
  // bottom edge on screen as --header-bottom, for the toasts: at the top of
  // the page the announcement strip sits above the nav and pushes it down;
  // once the strip has scrolled away the edge is just the header's height.
  const headerRef = useRef<HTMLDivElement>(null);

  // Once the page is scrolled, the bar shrinks and the logo scales down, so
  // the pinned header takes less of the screen. Two thresholds, not one: the
  // header shrinking shortens the page, which near a single threshold would
  // flip it straight back and make it flicker.
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const update = () => {
      const y = window.scrollY;
      setCompact((current) => (current ? y > 24 : y > 96));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const root = document.documentElement;
    let frame = 0;
    const publishBottom = () => {
      frame = 0;
      root.style.setProperty('--header-bottom', `${header.getBoundingClientRect().bottom}px`);
    };
    // Scrolling fires far more often than frames are drawn: one write each.
    const onScroll = () => {
      frame ||= requestAnimationFrame(publishBottom);
    };
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--header-h', `${header.offsetHeight}px`);
      publishBottom();
    });
    observer.observe(header);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
      root.style.removeProperty('--header-h');
      root.style.removeProperty('--header-bottom');
    };
  }, []);
  const isAdmin = pathname.startsWith('/admin');
  const isCatalog = pathname === '/catalog';
  const isAbout = pathname === '/about';
  const isContact = pathname === '/contact';
  const isWishlist = pathname === '/wishlist';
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
  // Account and cart belong to the shop: admins get their own
  // account actions in the dashboard sidebar, and the cart drawer isn't
  // mounted on admin pages.
  const showShopIcons = !isComingSoon && !isAdmin;

  const closeMenu = () => setIsMenuOpen(false);

  // Moving to another page: the new page fades in softly instead of cutting
  // in. Not on the first load (the homepage hero has its own entrance), not in
  // admin, not with reduced motion. Opacity only: a transform here would
  // break the sticky and fixed bars inside the pages.
  const contentRef = useRef<HTMLDivElement>(null);
  const isFirstPage = useRef(true);
  useEffect(() => {
    if (isFirstPage.current) {
      isFirstPage.current = false;
      return;
    }
    if (isAdmin || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    contentRef.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], {
      duration: 320,
      easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
    });
  }, [pathname, isAdmin]);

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
        {/* Outside the sticky header: the strip scrolls away with the page and
            only the nav stays pinned. */}
        {!isAdmin && !isComingSoon && <AnnouncementBar />}
        <div ref={headerRef} className="sticky top-0 z-40">
          <OfflineBanner />
          <nav className="relative bg-background/95 backdrop-blur-md">
            {/* The bottom edge: a gold hairline fading out at both ends, with
                the small diamond of the page dividers at its centre. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center"
            >
              <span className="h-px flex-1 bg-gradient-to-r from-border/60 to-gold/60" />
              <span className="mx-2 hidden h-1.5 w-1.5 translate-y-[0.5px] rotate-45 border border-gold/80 bg-background lg:block" />
              <span className="h-px flex-1 bg-gradient-to-l from-border/60 to-gold/60" />
            </div>
            {/* Wide screens: logo, links centred, then the controls, as three
                columns (the outer two equal, so the links sit in the true
                middle). Narrower, the links move into the menu. */}
            <div
              className={`mx-auto flex max-w-7xl items-center justify-between gap-4 px-3 transition-[height] duration-300 motion-reduce:transition-none sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-8 ${
                compact ? 'h-14 lg:h-16' : 'h-16 lg:h-20'
              }`}
            >
              <Link to="/" className="min-w-0 lg:justify-self-start" onClick={closeMenu}>
                {/* Scaled rather than resized, so the change can glide. */}
                <Logo
                  className={`transition-transform duration-300 ltr:origin-left rtl:origin-right motion-reduce:transition-none ${
                    compact ? 'scale-[0.85] lg:scale-75' : ''
                  }`}
                />
              </Link>
              <div className="hidden items-center gap-8 lg:flex xl:gap-10">
                {!isComingSoon && (
                  <>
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
                      className={`hidden lg:inline ${navLinkClass(isContact)}`}
                      to="/contact"
                      aria-current={isContact ? 'page' : undefined}
                    >
                      {t('nav.contact')}
                    </Link>
                  </>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:justify-self-end">
                {/* Prices in the shopper's currency (only while delivery abroad is
                    on). Below md it moves into the menu, where there is room. */}
                {showShopIcons && <CurrencySelect className="hidden md:flex" />}
                {/* The same short rule as between EN and اردو, so the two
                    read as one family of dividers. */}
                {showShopIcons && currencyShown && (
                  <span aria-hidden="true" className="mx-1 hidden h-3.5 w-px bg-border md:block" />
                )}
                {/* Phones: language and theme move into the menu, so the bar keeps
                    just the shopping icons. (The coming-soon page has no menu.) */}
                <div
                  role="group"
                  aria-label={t('nav.language')}
                  // Two words split by a short rule, not a filled block: the
                  // one in use is in ink with a gold hairline under it, the
                  // other faded, as the nav links mark the current page.
                  className={`${isComingSoon ? 'flex' : 'hidden sm:flex'} items-center`}
                >
                  {(['en', 'ur'] as const).map((language, index) => {
                    const active = i18n.language === language;
                    return (
                      <span key={language} className="flex items-center">
                        {index > 0 && <span aria-hidden="true" className="h-3.5 w-px bg-border" />}
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={() => void setLanguage(language)}
                          className={`relative h-8 px-2 transition after:absolute after:inset-x-2 after:bottom-1 after:h-px after:bg-gold after:transition-transform after:duration-300 after:content-[''] hover:text-ember motion-reduce:after:transition-none sm:h-9 ${
                            language === 'en'
                              ? 'text-[13px] tracking-[0.04em]'
                              : 'text-base leading-none'
                          } ${
                            active
                              ? 'text-foreground after:scale-x-100'
                              : 'opacity-60 after:scale-x-0 hover:opacity-100'
                          }`}
                        >
                          {language === 'en' ? 'EN' : 'اردو'}
                        </button>
                      </span>
                    );
                  })}
                </div>
                {/* Display settings (language, theme), then account and cart
                    last — the far corner is where shoppers look for the cart. */}
                <HoverLabel
                  label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
                  className={isComingSoon ? '' : 'hidden sm:inline-flex'}
                >
                  <button
                    onClick={toggleTheme}
                    className="tap-44 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm transition hover:bg-secondary sm:h-9 sm:w-9"
                    aria-label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
                  >
                    {theme === 'dark' ? (
                      <Sun className="h-4 w-4 text-[var(--icon-color)]" />
                    ) : (
                      <Moon className="h-4 w-4 text-[var(--icon-color)]" />
                    )}
                  </button>
                </HoverLabel>
                {showShopIcons && <AccountLink onNavigate={closeMenu} />}
                {showShopIcons && (
                  <HoverLabel label={t('cart.openCart', { count: itemCount })}>
                    <button
                      type="button"
                      onClick={() => {
                        closeMenu();
                        openDrawer();
                      }}
                      // The one framed control: on hover it fills with ember, the
                      // icon turning cream, so the cart warms under the pointer.
                      className="group/cart relative tap-44 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border transition hover:border-ember hover:bg-ember sm:h-9 sm:w-9"
                      aria-label={t('cart.openCart', { count: itemCount })}
                      aria-haspopup="dialog"
                    >
                      {/* Keyed on the bump count so the animation replays on every add. */}
                      <ShoppingBag
                        key={`icon-${cartBumps}`}
                        className={`h-4 w-4 text-[var(--icon-color)] transition-colors group-hover/cart:text-ember-foreground ${cartBumps ? 'cart-bump' : ''}`}
                      />
                      {itemCount > 0 && (
                        <span
                          key={`badge-${cartBumps}`}
                          className={`absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-ember px-1 text-[12px] ring-2 ring-background leading-none text-ember-foreground ${cartBumps ? 'cart-badge-pop' : ''}`}
                        >
                          {itemCount > 99 ? '99+' : itemCount}
                        </span>
                      )}
                    </button>
                  </HoverLabel>
                )}
                {!isComingSoon && (
                  <button
                    onClick={() => setIsMenuOpen((open) => !open)}
                    className="tap-44 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border lg:hidden sm:h-9 sm:w-9"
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
                    className={mobileNavLinkClass(isContact)}
                    to="/contact"
                    onClick={closeMenu}
                    aria-current={isContact ? 'page' : undefined}
                  >
                    {t('nav.contact')}
                  </Link>
                  {/* The wishlist has no icon in the bar: on phones it lives
                      here, under the pages, and in the account. */}
                  {showShopIcons && (
                    <Link
                      className={`mt-1 flex items-center gap-2 border-t border-border/70 pt-3.5 ${mobileNavLinkClass(isWishlist)}`}
                      to="/wishlist"
                      onClick={closeMenu}
                      aria-current={isWishlist ? 'page' : undefined}
                    >
                      <Heart
                        aria-hidden="true"
                        className={`h-4 w-4 text-ember ${wishlistCount > 0 ? 'fill-current' : ''}`}
                      />
                      <span className="flex-1">{t('account.tab.wishlist')}</span>
                      {wishlistCount > 0 && (
                        <span className="min-w-5 rounded-full bg-secondary px-1.5 py-0.5 text-center text-[12px] leading-none">
                          {wishlistCount > 99 ? '99+' : wishlistCount}
                        </span>
                      )}
                    </Link>
                  )}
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
                <CurrencySelect
                  size="large"
                  showLabel
                  className="mt-3 border-t border-border/70 pt-3 md:hidden"
                />
              </div>
            )}
          </nav>
        </div>
        <div ref={contentRef}>{children}</div>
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
            // In the shop's own dark ink, so it sits with the palette; the icon
            // keeps WhatsApp's green so it's still recognised at a glance.
            className="pointer-events-auto relative flex items-center gap-2 rounded-full border border-white/10 bg-primary px-5 py-3.5 text-sm text-primary-foreground shadow-[0_10px_15px_-3px_rgb(var(--shadow-ink)/calc(0.1*var(--shadow-k))),0_4px_6px_-4px_rgb(var(--shadow-ink)/calc(0.1*var(--shadow-k)))] transition hover:-translate-y-px hover:brightness-110"
          >
            <MessageCircle className="h-5 w-5 shrink-0 text-[#25D366] dark:text-[#128C7E]" />
            <span className="hidden sm:inline">{t('common.chatWithUs')}</span>
          </a>
        </div>
      )}
    </div>
  );
}
