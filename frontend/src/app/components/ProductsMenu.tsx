import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Gift } from 'lucide-react';
import { useCategories } from '@/app/queries/categories';
import { useGiftCardsOnSale } from '@/app/queries/orders';
import { categoryIcon } from '@/app/lib/categoryIcon';
import ImageTile from '@/app/components/ImageTile';
import { thumbOf } from '@/app/lib/coverImage';

// The navbar's Keepsakes menu: every keepsake (/keepsakes) first, then the
// same live, admin-managed categories as the homepage "What We Offer"
// section, each linking to its /category/:slug page.

const GIFT_CARDS_PATH = '/gift-cards';
const KEEPSAKES_PATH = '/keepsakes';
const inProducts = (pathname: string) =>
  pathname === KEEPSAKES_PATH || pathname.startsWith('/category/') || pathname === GIFT_CARDS_PATH;

function useCategoryLinks() {
  const { i18n } = useTranslation();
  const query = useCategories(i18n.language);
  return { categories: query.data ?? [], loading: query.isPending, error: query.isError };
}

/**
 * The category's name, as its page is headed, with the tagline under it to
 * say what the thing is (names are poetic: "The Letter Desk").
 */
function CategoryLabel({ name, tagline }: { name: string; tagline?: string | null }) {
  return (
    <span className="min-w-0">
      <span className="block">{name}</span>
      {tagline && tagline !== name && (
        <span className="block text-xs leading-snug opacity-65">{tagline}</span>
      )}
    </span>
  );
}

export function ProductsMenu({ linkClass }: { linkClass: (active: boolean) => string }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { categories, loading, error } = useCategoryLinks();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const menuId = useId();
  const giftCardsOnSale = useGiftCardsOnSale();
  const isActive = inProducts(pathname);

  // Close on route change, outside click, and Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  // Hover opens on desktop pointers; a short delay stops the menu snapping
  // shut while the cursor crosses the gap between trigger and panel.
  const openNow = () => {
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const closeSoon = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 150);
  };

  return (
    <div
      ref={rootRef}
      className="relative hidden lg:block"
      onMouseEnter={openNow}
      onMouseLeave={closeSoon}
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        type="button"
        className={`inline-flex items-center gap-1 ${linkClass(isActive)}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        {t('nav.products')}
        <ChevronDown
          className={`h-4 w-4 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div id={menuId} className="absolute left-1/2 top-full z-50 -translate-x-1/2 pt-4">
          <div
            className={`${categories.length > 3 ? 'w-[34rem]' : 'w-80'} max-w-[calc(100vw-2rem)] rounded-sm border border-border bg-background/95 p-1.5 shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k))),0_12px_28px_rgb(var(--shadow-ink)/calc(0.14*var(--shadow-k)))] backdrop-blur-md`}
          >
            <Link
              to={KEEPSAKES_PATH}
              onClick={() => setOpen(false)}
              aria-current={pathname === KEEPSAKES_PATH ? 'page' : undefined}
              className={`mb-1 block rounded-sm border-b border-border/70 px-3 py-2 text-sm transition hover:bg-secondary hover:text-ember ${
                pathname === KEEPSAKES_PATH ? 'bg-secondary text-ember' : ''
              }`}
            >
              {t('nav.viewAllProducts')}
            </Link>
            {loading ? (
              <div className="space-y-1.5 p-1.5">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="shimmer h-5 rounded-sm" />
                ))}
              </div>
            ) : error || categories.length === 0 ? (
              <p className="px-3 py-2 text-sm italic opacity-70">{t('offer.empty')}</p>
            ) : (
              // Two columns once there are enough categories to fill them,
              // each with its cover photo (the same one as on the homepage)
              // so the menu shows what's on the shelf, not just names.
              <ul
                className={`grid max-h-[60vh] gap-0.5 overflow-y-auto ${
                  categories.length > 3 ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {categories.map((category) => {
                  const href = `/category/${category.slug}`;
                  const current = pathname === href;
                  const Icon = categoryIcon(category.slug);
                  return (
                    <li key={category._id}>
                      <Link
                        to={href}
                        aria-current={current ? 'page' : undefined}
                        className={`group/item flex items-center gap-3 rounded-sm p-2 text-sm transition hover:bg-secondary hover:text-ember ${
                          current ? 'bg-secondary text-ember' : ''
                        }`}
                      >
                        <ImageTile
                          className="h-14 w-14 shrink-0"
                          src={thumbOf(category.coverImage) || undefined}
                          placeholder={
                            <Icon
                              aria-hidden="true"
                              strokeWidth={1.25}
                              className="h-5 w-5 shrink-0 text-tile-accent"
                            />
                          }
                        />
                        <CategoryLabel name={category.name} tagline={category.tagline} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            {giftCardsOnSale && (
              <div className="mt-1 border-t border-border/70 pt-1">
                <Link
                  to={GIFT_CARDS_PATH}
                  onClick={() => setOpen(false)}
                  aria-current={pathname === GIFT_CARDS_PATH ? 'page' : undefined}
                  className={`group/item flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm transition hover:bg-secondary hover:text-ember ${
                    pathname === GIFT_CARDS_PATH ? 'bg-secondary text-ember' : ''
                  }`}
                >
                  <Gift
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className={`h-4 w-4 shrink-0 transition group-hover/item:text-ember ${
                      pathname === GIFT_CARDS_PATH
                        ? 'text-ember'
                        : 'text-[var(--icon-color)] opacity-80'
                    }`}
                  />
                  <span>{t('nav.giftCards')}</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Rows inside the phone menu's Keepsakes list: a size under the main links.
const subLinkClass = (active: boolean) =>
  `rounded-sm px-3 py-2 text-base transition hover:bg-secondary/60 hover:text-ember ${
    active ? 'bg-secondary/60 text-ember' : 'opacity-85'
  }`;

export function MobileProductsMenu({
  linkClass,
  onNavigate,
}: {
  linkClass: (active: boolean) => string;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { categories, loading, error } = useCategoryLinks();
  const [open, setOpen] = useState(inProducts(pathname));
  const giftCardsOnSale = useGiftCardsOnSale();
  const menuId = useId();

  return (
    <div>
      <button
        type="button"
        className={`flex w-full items-center justify-between ${linkClass(inProducts(pathname))}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        {t('nav.products')}
        <ChevronDown
          className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          id={menuId}
          className="mb-1 ms-4 mt-0.5 flex flex-col gap-0.5 border-s border-gold/40 ps-2"
        >
          <Link
            to={KEEPSAKES_PATH}
            onClick={onNavigate}
            aria-current={pathname === KEEPSAKES_PATH ? 'page' : undefined}
            className={subLinkClass(pathname === KEEPSAKES_PATH)}
          >
            {t('nav.viewAllProducts')}
          </Link>
          {loading ? (
            <div className="shimmer my-1 h-10 rounded-sm" />
          ) : error || categories.length === 0 ? (
            <p className="px-3 py-2 text-sm italic opacity-70">{t('offer.empty')}</p>
          ) : (
            categories.map((category) => {
              const href = `/category/${category.slug}`;
              const Icon = categoryIcon(category.slug);
              return (
                <Link
                  key={category._id}
                  to={href}
                  onClick={onNavigate}
                  aria-current={pathname === href ? 'page' : undefined}
                  className={`flex items-center gap-3 ${subLinkClass(pathname === href)}`}
                >
                  {/* The cover photo, as in the desktop menu. */}
                  <ImageTile
                    className="h-10 w-10 shrink-0"
                    src={thumbOf(category.coverImage) || undefined}
                    placeholder={
                      <Icon
                        aria-hidden="true"
                        strokeWidth={1.25}
                        className="h-4 w-4 shrink-0 text-tile-accent"
                      />
                    }
                  />
                  <CategoryLabel name={category.name} tagline={category.tagline} />
                </Link>
              );
            })
          )}
          {giftCardsOnSale && (
            <Link
              to={GIFT_CARDS_PATH}
              onClick={onNavigate}
              aria-current={pathname === GIFT_CARDS_PATH ? 'page' : undefined}
              className={`flex items-center gap-3 ${subLinkClass(pathname === GIFT_CARDS_PATH)}`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-border">
                <Gift aria-hidden="true" strokeWidth={1.5} className="h-4 w-4 text-ember" />
              </span>
              <span>{t('nav.giftCards')}</span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
