import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Toaster } from 'sonner';
import { useTheme } from '@/app/theme/ThemeContext';

/**
 * Site-wide toasts, dressed in the parchment theme: popover card, hairline
 * border, Garamond, lake-teal tick for success and the destructive tone for
 * errors. Bottom-centre keeps clear of the WhatsApp and back-to-top buttons.
 */
export default function AppToaster() {
  const { theme } = useTheme();
  const { i18n } = useTranslation();

  return (
    <Toaster
      theme={theme === 'dark' ? 'dark' : 'light'}
      dir={i18n.language === 'ur' ? 'rtl' : 'ltr'}
      position="bottom-center"
      duration={3500}
      closeButton
      style={
        {
          fontFamily: 'inherit',
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
        } as CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            'shadow-[0_2px_4px_rgba(46,26,8,0.08),0_12px_28px_rgba(46,26,8,0.14)] backdrop-blur-md text-[15px]',
          success: '[&_[data-icon]]:text-lake',
          error: '[&_[data-icon]]:text-destructive',
          actionButton: '!bg-ember !text-ember-foreground !rounded-sm',
        },
      }}
    />
  );
}
