import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, UserPlus } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import { validateEmail } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { FieldInput } from '@/app/components/FormField';

/**
 * Shown when someone used Google/Facebook on the sign-in page but has no
 * account yet: one click creates it, instead of sending them to sign up.
 * When the provider shared no email, it also asks for one.
 */
export default function CreateAccountPrompt({
  provider,
  name,
  email,
  onConfirm,
  onCancel,
}: {
  provider: 'google' | 'facebook';
  name: string;
  /** null when the provider didn't share one — the customer types it. */
  email: string | null;
  onConfirm: (typedEmail?: string) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const typedEmail = useValidatedField(validateEmail);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const providerName = provider === 'google' ? 'Google' : 'Facebook';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email && typedEmail.validateNow()) return;
    setSubmitting(true);
    setError('');
    try {
      await onConfirm(email ? undefined : typedEmail.value.trim());
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="rounded-sm border border-ember/40 bg-ember/5 p-4 text-sm"
      role="alertdialog"
      aria-labelledby="create-account-prompt-title"
    >
      <p id="create-account-prompt-title" className="mb-1 font-medium">
        {t('account.noAccountTitle', { name })}
      </p>
      <p className="mb-4 opacity-80">
        {email
          ? t('account.noAccountForEmail', { email, provider: providerName })
          : t('account.noAccountNoEmail', { provider: providerName })}
      </p>
      {!email && (
        <FieldInput
          id="create-account-email"
          type="email"
          autoComplete="email"
          label={t('account.email')}
          value={typedEmail.value}
          onChange={typedEmail.onChange}
          onBlur={typedEmail.onBlur}
          error={typedEmail.error ? t(typedEmail.error) : undefined}
        />
      )}
      {error && <p className="mb-3 text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button
          disabled={submitting}
          className="inline-flex h-10 items-center gap-2 rounded-sm bg-primary px-4 text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          {t('account.createWith', { provider: providerName })}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="inline-flex h-10 items-center rounded-sm border border-border px-4 transition hover:bg-secondary"
        >
          {t('admin.form.cancel')}
        </button>
      </div>
    </form>
  );
}
