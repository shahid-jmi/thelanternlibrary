import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import { useAuth } from '@/app/auth/AuthContext';
import AuthSplitFrame from '@/app/components/AuthSplitFrame';
import { useAdminAuthPanel } from '@/app/components/admin/useAdminAuthPanel';
import StatusMessage from '@/app/components/StatusMessage';
import { FieldInput } from '@/app/components/FormField';
import { validateEmail, validatePassword } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';
import PageFrame from '@/app/components/PageFrame';
import Loader from '@/app/components/Loader';

export default function AdminLoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAuthenticated, login } = useAuth();
  const panel = useAdminAuthPanel();
  const email = useValidatedField(validateEmail);
  const password = useValidatedField(validatePassword);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) navigate('/admin/dashboard', { replace: true });
  }, [isAuthenticated, navigate]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const emailError = email.validateNow();
    const passwordError = password.validateNow();
    if (emailError || passwordError) return;

    setSubmitting(true);
    try {
      await login(email.value, password.value);
      navigate('/admin/dashboard', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError) || t('admin.login.error'));
    } finally {
      setSubmitting(false);
    }
  };

  // Already signed in: show the loader, not the form, while we move on to the
  // dashboard (its code is loaded on demand, which can take a moment).
  if (isAuthenticated) {
    return (
      <PageFrame compact>
        <Loader />
      </PageFrame>
    );
  }

  return (
    <AuthSplitFrame
      panel={panel}
      title={t('admin.login.title')}
      subtitle={t('admin.login.subtitle')}
    >
      <form onSubmit={revealErrorsOnSubmit(submit)} noValidate>
        <FieldInput
          id="admin-email"
          type="email"
          autoComplete="email"
          label={t('admin.login.email')}
          value={email.value}
          onChange={email.onChange}
          onBlur={email.onBlur}
          error={email.error ? t(email.error) : undefined}
        />

        <div className="mt-3">
          <FieldInput
            id="admin-password"
            type="password"
            autoComplete="current-password"
            label={t('admin.login.password')}
            value={password.value}
            onChange={password.onChange}
            onBlur={password.onBlur}
            error={password.error ? t(password.error) : undefined}
          />
        </div>

        <Link
          to="/admin/forgot-password"
          className="mt-3 inline-block text-sm text-ember transition hover:opacity-80"
        >
          {t('admin.login.forgotPassword')}
        </Link>

        {error && (
          <div className="mt-4">
            <StatusMessage tone="error">{error}</StatusMessage>
          </div>
        )}

        <button
          disabled={submitting}
          className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-ember text-xs uppercase tracking-label text-ember-foreground transition hover:brightness-110 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {t('admin.login.submit')}
        </button>
      </form>
    </AuthSplitFrame>
  );
}
