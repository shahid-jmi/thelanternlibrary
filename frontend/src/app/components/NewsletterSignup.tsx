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

/** "New arrivals and gatherings, now and then" — the footer sign-up. */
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
      <h3 className="mb-2 text-[10px] uppercase tracking-[0.3em] text-accent">
        {t('newsletter.title')}
      </h3>
      <p className="mb-3 text-sm leading-6 opacity-70">{t('newsletter.pitch')}</p>
      {signUp.isSuccess ? (
        <p role="status" className="flex items-center gap-2 text-sm text-ember">
          <Check className="h-4 w-4 shrink-0" />
          {t('newsletter.done')}
        </p>
      ) : (
        <form onSubmit={submit} className="flex max-w-sm gap-2">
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
            className={cn('h-10 min-w-0 flex-1 text-sm', fieldClass(signUp.isError))}
          />
          <Button variant="ember" type="submit" loading={signUp.isPending}>
            {t('newsletter.submit')}
          </Button>
        </form>
      )}
      {signUp.isError && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {getErrorMessage(signUp.error)}
        </p>
      )}
    </div>
  );
}
