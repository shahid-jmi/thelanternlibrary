import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { requestPasswordReset } from '@/app/api/auth';
import { getErrorMessage } from '@/app/api/client';
import { validateEmail } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import AuthSplitFrame from '@/app/components/AuthSplitFrame';
import { useAdminAuthPanel } from '@/app/components/admin/useAdminAuthPanel';
import StatusMessage from '@/app/components/StatusMessage';
import { FieldInput } from '@/app/components/FormField';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';

export default function AdminForgotPasswordPage() {
  const { t } = useTranslation();
  const panel = useAdminAuthPanel();
  const email = useValidatedField(validateEmail);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (email.validateNow()) return;

    setError('');
    setSubmitting(true);
    try {
      await requestPasswordReset(email.value);
      // Always show the same success state, whether or not the account
      // exists — the backend never reveals that either.
      setSubmitted(true);
    } catch (requestError) {
      setError(getErrorMessage(requestError) || t('admin.login.error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitFrame panel={panel} title={t('admin.forgotPassword.title')}>
      <div>
        {submitted ? (
          <StatusMessage>{t('admin.forgotPassword.success')}</StatusMessage>
        ) : (
          <form onSubmit={revealErrorsOnSubmit(submit)} noValidate>
            <p className="mb-5 text-sm opacity-75">{t('admin.forgotPassword.intro')}</p>
            <FieldInput
              id="forgot-password-email"
              type="email"
              autoComplete="email"
              label={t('admin.forgotPassword.email')}
              value={email.value}
              onChange={email.onChange}
              onBlur={email.onBlur}
              error={email.error ? t(email.error) : undefined}
            />

            {error && (
              <div className="mt-4">
                <StatusMessage tone="error">{error}</StatusMessage>
              </div>
            )}

            <button
              disabled={submitting}
              className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-ember text-xs uppercase tracking-label text-ember-foreground transition hover:brightness-110 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('admin.forgotPassword.submit')}
            </button>
          </form>
        )}

        <Link
          to="/admin"
          className="mt-6 inline-flex items-center gap-2 text-sm opacity-75 transition hover:opacity-100"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('admin.forgotPassword.backToLogin')}
        </Link>
      </div>
    </AuthSplitFrame>
  );
}
