import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import { subscribeToNewsletter } from '@/app/api/newsletter';
import { useCustomer } from '@/app/auth/CustomerContext';
import { fieldClass } from '@/app/components/FormField';
import { Button } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';

/**
 * "New arrivals and gatherings, now and then": the sign-up strip that opens
 * the footer, centred, with the heading in the site's display face.
 */
export default function NewsletterSignup({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { customer } = useCustomer();
  const [email, setEmail] = useState(customer?.email ?? '');
  const signUp = useMutation({ mutationFn: subscribeToNewsletter });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    signUp.mutate(email.trim());
  };

  return (
    <div className={className}>
      <h2 className="text-2xl sm:text-3xl">{t('newsletter.title')}</h2>
      <p className="mx-auto mb-5 mt-2 max-w-md text-balance text-[16px] italic leading-7 opacity-75">
        {t('newsletter.pitch')}
      </p>
      {signUp.isSuccess ? (
        <p role="status" className="flex items-center justify-center gap-2 text-ember">
          <Check className="h-4 w-4 shrink-0" />
          {t('newsletter.done')}
        </p>
      ) : (
        <form onSubmit={submit} className="mx-auto flex max-w-md gap-2">
          <label htmlFor="newsletter-email" className="sr-only">
            {t('newsletter.email')}
          </label>
          <input
            id="newsletter-email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            dir="ltr"
            placeholder={t('newsletter.email')}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={cn(
              'h-11 min-w-0 flex-1',
              fieldClass(signUp.isError),
              // Darker than the shared field default, so the only hint in the
              // field stays readable on the paper.
              'placeholder:text-muted-foreground placeholder:opacity-100'
            )}
          />
          <Button variant="ember" type="submit" loading={signUp.isPending} className="h-11">
            {t('newsletter.submit')}
          </Button>
        </form>
      )}
      {signUp.isError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {getErrorMessage(signUp.error)}
        </p>
      )}
    </div>
  );
}
