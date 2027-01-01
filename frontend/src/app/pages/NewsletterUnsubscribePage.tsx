import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { getErrorMessage } from '@/app/api/client';
import { unsubscribeFromNewsletter } from '@/app/api/newsletter';
import { unsubscribeFromCartReminders } from '@/app/api/customer';
import { usePageMeta } from '@/app/lib/usePageMeta';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import { Button } from '@/app/components/ui';
import { useNewsletterOpen } from '@/app/queries/orders';

const LISTS = {
  newsletter: { keys: 'newsletter', unsubscribe: unsubscribeFromNewsletter },
  cartReminders: { keys: 'cartReminders', unsubscribe: unsubscribeFromCartReminders },
} as const;

/**
 * The unsubscribe link in the newsletter welcome email, or in a cart
 * reminder. It asks for a click rather than unsubscribing on load, because
 * email scanners open links on their own.
 */
export default function NewsletterUnsubscribePage({
  list = 'newsletter',
}: {
  list?: keyof typeof LISTS;
}) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { keys, unsubscribe } = LISTS[list];
  const leave = useMutation({ mutationFn: () => unsubscribe(token) });
  // "Sign up again from the footer" only while the footer offers it.
  const newsletterOpen = useNewsletterOpen();
  const doneKey =
    list === 'newsletter' && !newsletterOpen
      ? 'newsletter.unsubscribedClosed'
      : `${keys}.unsubscribed`;
  usePageMeta({ title: t(`${keys}.unsubscribeTitle`), noindex: true });

  return (
    <PageFrame compact>
      <div className="mx-auto max-w-md rounded-sm border border-border bg-card p-6 text-center sm:p-8">
        <SealedLetter className="mx-auto h-10 w-auto text-accent" />
        <h1 className="mt-4 text-2xl tracking-tight">{t(`${keys}.unsubscribeTitle`)}</h1>
        {!token ? (
          <StatusMessage tone="error">{t('newsletter.badLink')}</StatusMessage>
        ) : leave.isSuccess ? (
          <p className="mt-3 leading-7 opacity-80">{t(doneKey)}</p>
        ) : (
          <>
            <p className="mt-3 leading-7 opacity-80">{t(`${keys}.unsubscribeAsk`)}</p>
            {leave.isError && (
              <StatusMessage tone="error">{getErrorMessage(leave.error)}</StatusMessage>
            )}
            <Button
              variant="ember"
              className="mt-5"
              loading={leave.isPending}
              onClick={() => leave.mutate()}
            >
              {t(`${keys}.unsubscribeButton`)}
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

/** A letter sealed with wax, in the site's line-art style: the newsletter as post. */
function SealedLetter({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 36"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 6h40v26H4z" />
      <path d="M4 6l20 15 20-15" />
      <circle cx="24" cy="21" r="4" fill="currentColor" fillOpacity="0.25" />
    </svg>
  );
}
