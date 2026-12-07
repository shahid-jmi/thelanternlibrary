import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { resetPassword } from '@/app/api/auth';
import { getErrorMessage } from '@/app/api/client';
import { validateConfirmPassword, validatePassword } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import AuthSplitFrame from '@/app/components/AuthSplitFrame';
import { useAdminAuthPanel } from '@/app/components/admin/useAdminAuthPanel';
import StatusMessage from '@/app/components/StatusMessage';
import { FieldInput } from '@/app/components/FormField';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';

export default function AdminResetPasswordPage() {
  const { t } = useTranslation();
  const panel = useAdminAuthPanel();
  const [searchParams, setSearchParams] = useSearchParams();
  // Captured once, then scrubbed from the address bar so the token doesn't
  // linger in browser history or leak via the Referer header.
  const [token] = useState(() => searchParams.get('token'));

  useEffect(() => {
    if (searchParams.has('token')) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const newPassword = useValidatedField(validatePassword);
  const confirmPassword = useValidatedField(validateConfirmPassword(newPassword.value));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) return;

    const errors = [newPassword.validateNow(), confirmPassword.validateNow()];
    if (errors.some(Boolean)) return;

    setError('');
    setSubmitting(true);
    try {
      await resetPassword(token, newPassword.value);
      setSubmitted(true);
    } catch (requestError) {
      setError(getErrorMessage(requestError) || t('admin.resetPassword.expiredOrInvalid'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitFrame panel={panel} title={t('admin.resetPassword.title')}>
      <div>
        {!token ? (
          <>
            <StatusMessage tone="error">{t('admin.resetPassword.invalidLink')}</StatusMessage>
            <Link
              to="/admin/forgot-password"
              className="mt-6 inline-block text-sm text-ember transition hover:opacity-80"
            >
              {t('admin.resetPassword.requestNewLink')}
            </Link>
          </>
        ) : submitted ? (
          <>
            <StatusMessage>{t('admin.resetPassword.success')}</StatusMessage>
            <Link
              to="/admin"
              className="mt-6 inline-block text-sm text-ember transition hover:opacity-80"
            >
              {t('admin.resetPassword.goToLogin')}
            </Link>
          </>
        ) : (
          <form onSubmit={revealErrorsOnSubmit(submit)} noValidate>
            <FieldInput
              id="reset-password-new"
              type="password"
              autoComplete="new-password"
              label={t('admin.resetPassword.newPassword')}
              value={newPassword.value}
              onChange={newPassword.onChange}
              onBlur={newPassword.onBlur}
              error={newPassword.error ? t(newPassword.error) : undefined}
            />

            <div className="mt-4">
              <FieldInput
                id="reset-password-confirm"
                type="password"
                autoComplete="new-password"
                label={t('admin.resetPassword.confirmPassword')}
                value={confirmPassword.value}
                onChange={confirmPassword.onChange}
                onBlur={confirmPassword.onBlur}
                error={confirmPassword.error ? t(confirmPassword.error) : undefined}
              />
            </div>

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
              {t('admin.resetPassword.submit')}
            </button>
          </form>
        )}
      </div>
    </AuthSplitFrame>
  );
}
