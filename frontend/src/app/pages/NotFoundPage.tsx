import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import LanternMark from '@/app/components/LanternMark';
import PageFrame from '@/app/components/PageFrame';
import { usePageMeta } from '@/app/lib/usePageMeta';

/** Any address the site doesn't have, and books, products or categories that are gone. */
export default function NotFoundPage({ heading }: { heading?: string }) {
  const { t } = useTranslation();
  const title = heading ?? t('notFound.title');
  usePageMeta({ title, noindex: true });

  return (
    <PageFrame compact>
      <div className="mx-auto max-w-lg text-center">
        <LanternMark className="mx-auto h-20 w-auto text-accent opacity-90" />
        <p className="mt-6 text-xs uppercase tracking-widest text-accent">404</p>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">{title}</h1>
        <p className="mt-4 leading-7 opacity-75">{t('notFound.text')}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="rounded-sm bg-ember px-6 py-3.5 text-xs uppercase tracking-label text-ember-foreground transition hover:brightness-110"
          >
            {t('notFound.home')}
          </Link>
          <Link
            to="/catalog"
            className="rounded-sm border border-[var(--button-border)] px-6 py-3.5 text-xs uppercase tracking-label transition hover:border-ember hover:text-ember"
          >
            {t('notFound.books')}
          </Link>
        </div>
      </div>
    </PageFrame>
  );
}
