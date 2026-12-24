import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import SwingingLantern from '@/app/components/SwingingLantern';
import PageFrame from '@/app/components/PageFrame';
import { usePageMeta } from '@/app/lib/usePageMeta';
import { buttonClasses } from '@/app/components/ui/Button';

/** Any address the site doesn't have, and books, products or categories that are gone. */
export default function NotFoundPage({ heading }: { heading?: string }) {
  const { t } = useTranslation();
  const title = heading ?? t('notFound.title');
  usePageMeta({ title, noindex: true });

  return (
    <PageFrame compact>
      <div className="mx-auto max-w-lg text-center">
        <SwingingLantern />
        <p className="mt-6 text-xs uppercase tracking-widest text-accent">404</p>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">{title}</h1>
        <p className="mt-4 leading-7 opacity-75">{t('notFound.text')}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className={buttonClasses()}>
            {t('notFound.home')}
          </Link>
          <Link to="/catalog" className={buttonClasses({ variant: 'ember-outline' })}>
            {t('notFound.books')}
          </Link>
        </div>
      </div>
    </PageFrame>
  );
}
