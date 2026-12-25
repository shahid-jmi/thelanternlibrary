import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Toaster, type ToasterProps } from 'sonner';
import { useTheme } from '@/app/theme/ThemeContext';
import { ADMIN_TOASTER_ID } from '@/app/lib/toast';

// Just under the header's bottom edge on screen, kept in --header-bottom by
// Shell: below the announcement strip and nav at the top of the page, below
// the nav alone once the strip has scrolled away.
const TOP = 'calc(var(--header-bottom, var(--header-h, 6rem)) + 0.75rem)';
// Line up with the header's edges (max-w-7xl, lg:px-8).
const EDGE = 'max(1rem, calc((100% - 80rem) / 2 + 2rem))';

const themeVars = (width: string) =>
  ({
    fontFamily: 'inherit',
    '--normal-bg': 'var(--popover)',
    '--normal-text': 'var(--foreground)',
    '--normal-border': 'var(--border)',
    '--border-radius': 'var(--radius)',
    '--width': width,
  }) as CSSProperties;

// Shared look: popover card with a coloured leading edge (lake teal for
// success, destructive for errors, ember otherwise), the icon in a small
// tinted badge, an optional second line, the action as a quiet text link.
const EDGE_COLOURS =
  '!border-s-[3px] !border-s-ember data-[type=success]:!border-s-lake data-[type=error]:!border-s-destructive shadow-[0_2px_4px_rgb(var(--shadow-ink)/calc(0.08*var(--shadow-k))),0_14px_30px_rgb(var(--shadow-ink)/calc(0.16*var(--shadow-k)))] backdrop-blur-md';
const ICON_COLOURS =
  '!m-0 !justify-center rounded-full bg-ember/12 text-ember in-data-[type=success]:bg-lake/15 in-data-[type=success]:text-lake in-data-[type=error]:bg-destructive/12 in-data-[type=error]:text-destructive [&_svg]:!m-0';
const ACTION =
  '!ms-auto !h-auto self-center !bg-transparent !p-0 !text-ember underline-offset-4 hover:!underline';

/**
 * Two toasters, both without a close button (they leave on their own, or
 * with a swipe):
 *
 * - Storefront (default): compact, top right under the header and in line
 *   with the cart icon, so "Added to your cart" appears where the cart lives.
 * - Admin (`toasterId: ADMIN_TOASTER_ID`): larger and top centre, so the
 *   result of an add / edit / delete is hard to miss.
 *
 * On phones both span the width under the header. Urdu mirrors the storefront
 * one to the top left.
 */
export default function AppToaster() {
  const { theme } = useTheme();
  const { i18n } = useTranslation();
  const rtl = i18n.language === 'ur';

  const shared: ToasterProps = {
    theme: theme === 'dark' ? 'dark' : 'light',
    dir: rtl ? 'rtl' : 'ltr',
    gap: 10,
    mobileOffset: { top: TOP, left: '0.75rem', right: '0.75rem' },
  };

  return (
    <>
      <Toaster
        {...shared}
        position={rtl ? 'top-left' : 'top-right'}
        duration={3500}
        offset={{ top: TOP, right: EDGE, left: EDGE }}
        style={themeVars('22rem')}
        toastOptions={{
          classNames: {
            toast: `!items-start !gap-3 !py-3.5 !ps-3.5 !pe-4 ${EDGE_COLOURS}`,
            icon: `!h-8 !w-8 [&_svg]:h-4 [&_svg]:w-4 ${ICON_COLOURS}`,
            content: '!gap-0.5 self-center',
            title: '!text-sm !font-normal leading-snug',
            description: '!text-[13px] italic opacity-70 truncate max-w-[13rem]',
            actionButton: `!text-sm ${ACTION}`,
          },
        }}
      />
      <Toaster
        {...shared}
        id={ADMIN_TOASTER_ID}
        position="top-center"
        duration={4500}
        offset={{ top: TOP }}
        style={themeVars('28rem')}
        toastOptions={{
          classNames: {
            toast: `!items-center !gap-4 !py-4 !ps-4 !pe-5 ${EDGE_COLOURS}`,
            icon: `!h-10 !w-10 [&_svg]:h-5 [&_svg]:w-5 ${ICON_COLOURS}`,
            content: '!gap-1',
            title: '!text-base !font-normal leading-snug',
            description: '!text-sm italic opacity-70',
            actionButton: `!text-sm ${ACTION}`,
          },
        }}
      />
    </>
  );
}
