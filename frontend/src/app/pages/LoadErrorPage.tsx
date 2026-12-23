import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import LanternMark from '@/app/components/LanternMark';
import PageFrame from '@/app/components/PageFrame';
import { usePageMeta } from '@/app/lib/usePageMeta';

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
        <LanternMark className="mx-auto h-20 w-auto text-accent opacity-90" />
        <h1 className="mt-6 text-3xl leading-tight sm:text-4xl">{t('loadError.title')}</h1>
        <p className="mt-4 leading-7 opacity-75">{t('loadError.text')}</p>
        {message && <p className="mt-2 text-sm opacity-60">{message}</p>}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="rounded-sm bg-ember px-6 py-3.5 text-xs uppercase tracking-label text-ember-foreground transition hover:brightness-110"
          >
            {t('loadError.retry')}
          </button>
          <Link
            to="/"
            className="rounded-sm border border-[var(--button-border)] px-6 py-3.5 text-xs uppercase tracking-label transition hover:border-ember hover:text-ember"
          >
            {t('notFound.home')}
          </Link>
        </div>
      </div>
    </PageFrame>
  );
}
