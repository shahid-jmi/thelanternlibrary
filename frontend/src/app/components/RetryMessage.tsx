import { useTranslation } from 'react-i18next';
import { RotateCw } from 'lucide-react';

/**
 * A list or section that didn't load: what went wrong and a Try again button,
 * so the shopper isn't left with a dead end (the page-sized version is
 * LoadErrorPage).
 */
export default function RetryMessage({
  message,
  onRetry,
  retrying = false,
}: {
  message?: string;
  onRetry: () => void;
  retrying?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="mb-6 flex flex-col gap-3 rounded-sm border border-border bg-card p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-destructive">{message || t('loadError.text')}</p>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-sm border border-[var(--button-border)] px-4 transition hover:border-ember hover:text-ember disabled:opacity-60"
      >
        <RotateCw aria-hidden="true" className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
        {t('loadError.retry')}
      </button>
    </div>
  );
}
