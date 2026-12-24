import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import SwingingLantern from '@/app/components/SwingingLantern';
import PageFrame from '@/app/components/PageFrame';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { buttonClasses } from '@/app/components/ui/Button';

/**
 * A book, product or category that exists but didn't load (offline, the
 * server down, a timeout). Laid out like the 404 page, with a way to try
 * again and a way out, instead of a bare error line.
 */
export default function LoadErrorPage({
  message,
  onRetry,
}: {
  /** What went wrong, in words (from getErrorMessage). */
  message?: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  usePageMeta({ title: t('loadError.title'), noindex: true });

  return (
    <PageFrame compact>
      <div role="alert" className="mx-auto max-w-lg text-center">
        <SwingingLantern />
        <h1 className="mt-6 text-3xl leading-tight sm:text-4xl">{t('loadError.title')}</h1>
        <p className="mt-4 leading-7 opacity-75">{t('loadError.text')}</p>
        {message && <p className="mt-2 text-sm opacity-65">{message}</p>}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={onRetry} className={buttonClasses()}>
            {t('loadError.retry')}
          </button>
          <Link to="/" className={buttonClasses({ variant: 'ember-outline' })}>
            {t('notFound.home')}
          </Link>
        </div>
      </div>
    </PageFrame>
  );
}
