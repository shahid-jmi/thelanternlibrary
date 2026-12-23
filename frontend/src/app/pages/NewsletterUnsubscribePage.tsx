import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { MailX } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import { unsubscribeFromNewsletter } from '@/app/api/newsletter';
import { usePageMeta } from '@/app/lib/usePageMeta';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import { Button } from '@/app/components/ui';

/**
 * The link in the welcome email. It asks for a click rather than
 * unsubscribing on load, because email scanners open links on their own.
 */
export default function NewsletterUnsubscribePage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const leave = useMutation({ mutationFn: () => unsubscribeFromNewsletter(token) });
  usePageMeta({ title: t('newsletter.unsubscribeTitle'), noindex: true });

  return (
    <PageFrame compact>
      <div className="mx-auto max-w-md rounded-sm border border-border bg-card p-6 text-center sm:p-8">
        <MailX aria-hidden="true" className="mx-auto h-8 w-8 text-accent" strokeWidth={1.5} />
        <h1 className="mt-4 text-2xl tracking-[0.04em]">{t('newsletter.unsubscribeTitle')}</h1>
        {!token ? (
          <StatusMessage tone="error">{t('newsletter.badLink')}</StatusMessage>
        ) : leave.isSuccess ? (
          <p className="mt-3 leading-7 opacity-80">{t('newsletter.unsubscribed')}</p>
        ) : (
          <>
            <p className="mt-3 leading-7 opacity-80">{t('newsletter.unsubscribeAsk')}</p>
            {leave.isError && (
              <StatusMessage tone="error">{getErrorMessage(leave.error)}</StatusMessage>
            )}
            <Button
              variant="ember"
              className="mt-5"
              loading={leave.isPending}
              onClick={() => leave.mutate()}
            >
              {t('newsletter.unsubscribeButton')}
            </Button>
          </>
        )}
        <Link to="/" className="mt-6 block text-sm opacity-75 hover:opacity-100">
          {t('newsletter.backToShop')}
        </Link>
      </div>
    </PageFrame>
  );
}
