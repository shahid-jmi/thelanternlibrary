import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import {
  requestCustomerPasswordReset,
  resetCustomerPassword,
  verifyEmail,
} from '@/app/api/customer';
import { useCustomer } from '@/app/auth/CustomerContext';
import { safeNext } from '@/app/auth/RequireCustomer';
import SocialSignIn from '@/app/auth/SocialSignIn';
import EmailCodeStep from '@/app/auth/EmailCodeStep';
import PhoneField from '@/app/components/PhoneField';
import { validateOptionalPhoneNumber } from '@/app/lib/phone';
import {
  validateConfirmPassword,
  validateEmail,
  validatePassword,
  validateRequired,
} from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import PageFrame from '@/app/components/PageFrame';
import AuthSplitFrame from '@/app/components/AuthSplitFrame';
import { FieldInput } from '@/app/components/FormField';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';
import { buttonClasses } from '@/app/components/ui/Button';

/** Customer auth pages share the split frame with a customer welcome panel. */
function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <AuthSplitFrame
      title={title}
      subtitle={subtitle}
      footer={footer}
      panel={{
        title: t('account.panel.title'),
        points: [
          t('account.panel.perkOrders'),
          t('account.panel.perkAddresses'),
          t('account.panel.perkCart'),
        ],
      }}
    >
      {children}
    </AuthSplitFrame>
  );
}

function SubmitButton({ submitting, children }: { submitting: boolean; children: ReactNode }) {
  return (
    <button disabled={submitting} className={buttonClasses({ className: 'mt-2 w-full' })}>
      {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

// Signed-in visitors don't need the sign-in / sign-up pages. Returns true
// while a stored session is still being checked or the redirect is pending,
// so the page shows a loader instead of flashing the form.
function useRedirectIfSignedIn(next: string): boolean {
  const { isSignedIn, isLoading } = useCustomer();
  const navigate = useNavigate();
  useEffect(() => {
    if (isSignedIn) navigate(next, { replace: true });
  }, [isSignedIn, navigate, next]);
  return isSignedIn || isLoading;
}

function CheckingSession() {
  return (
    <PageFrame compact>
      <Loader />
    </PageFrame>
  );
}

export function CustomerLoginPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const { login } = useCustomer();
  const navigate = useNavigate();
  const email = useValidatedField(validateEmail);
  const password = useValidatedField(validateRequired);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // The email to confirm, when the account never confirmed it.
  const [confirming, setConfirming] = useState<string | null>(null);
  const checkingSession = useRedirectIfSignedIn(next);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if ([email.validateNow(), password.validateNow()].some(Boolean)) return;
    setSubmitting(true);
    setError('');
    try {
      const result = await login(email.value.trim(), password.value);
      if ('status' in result) {
        setConfirming(result.email);
        return;
      }
      navigate(next, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const nextQuery = next !== '/account' ? `?next=${encodeURIComponent(next)}` : '';

  if (checkingSession && !confirming) return <CheckingSession />;

  if (confirming) {
    return (
      <AuthCard title={t('account.confirmEmailTitle')}>
        <EmailCodeStep
          email={confirming}
          onVerified={() => navigate(next, { replace: true })}
          onBack={() => setConfirming(null)}
          backLabel={t('account.codeBackToSignIn')}
        />
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t('account.signIn')}
      subtitle={t('account.signInSubtitle')}
      footer={
        <>
          {t('account.noAccount')}{' '}
          <Link
            to={`/account/register${nextQuery}`}
            className="tap-target text-ember hover:opacity-80"
          >
            {t('account.createAccount')}
          </Link>
        </>
      }
    >
      <form onSubmit={revealErrorsOnSubmit(submit)} noValidate>
        <FieldInput
          id="customer-email"
          type="email"
          autoComplete="email"
          label={t('account.email')}
          value={email.value}
          onChange={email.onChange}
          onBlur={email.onBlur}
          error={email.error ? t(email.error) : undefined}
        />
        <FieldInput
          id="customer-password"
          type="password"
          autoComplete="current-password"
          label={t('account.password')}
          value={password.value}
          onChange={password.onChange}
          onBlur={password.onBlur}
          error={password.error ? t(password.error) : undefined}
        />
        <Link
          to="/account/forgot-password"
          className="tap-target -mt-2 mb-4 text-sm text-ember hover:opacity-80"
        >
          {t('account.forgotPassword')}
        </Link>
        {error && <StatusMessage tone="error">{error}</StatusMessage>}
        <SubmitButton submitting={submitting}>{t('account.signIn')}</SubmitButton>
      </form>
      <SocialSignIn
        intent="signin"
        next={next}
        onSignedIn={() => navigate(next, { replace: true })}
      />
    </AuthCard>
  );
}

export function CustomerRegisterPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const { register } = useCustomer();
  const navigate = useNavigate();
  const name = useValidatedField(validateRequired);
  const email = useValidatedField(validateEmail);
  // Optional; the same rule as the profile's phone, which it becomes.
  const phone = useValidatedField(validateOptionalPhoneNumber);
  const password = useValidatedField(validatePassword);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Signed up: the email the code went to, waiting for it to be typed in.
  const [confirming, setConfirming] = useState<string | null>(null);
  const checkingSession = useRedirectIfSignedIn(next);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = [
      name.validateNow(),
      email.validateNow(),
      phone.validateNow(),
      password.validateNow(),
    ];
    if (errors.some(Boolean)) return;
    setSubmitting(true);
    setError('');
    try {
      const pending = await register({
        name: name.value.trim(),
        email: email.value.trim(),
        phone: phone.value.trim(),
        password: password.value,
      });
      setConfirming(pending.email);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const nextQuery = next !== '/account' ? `?next=${encodeURIComponent(next)}` : '';

  if (checkingSession && !confirming) return <CheckingSession />;

  if (confirming) {
    return (
      <AuthCard title={t('account.confirmEmailTitle')}>
        <EmailCodeStep
          email={confirming}
          onVerified={() => navigate(next, { replace: true })}
          // Back to the form, filled in, to fix a mistyped email.
          onBack={() => setConfirming(null)}
          backLabel={t('account.codeChangeEmail')}
        />
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t('account.createAccount')}
      footer={
        <>
          {t('account.haveAccount')}{' '}
          <Link to={`/account/login${nextQuery}`} className="text-ember hover:opacity-80">
            {t('account.signIn')}
          </Link>
        </>
      }
    >
      <p className="-mt-2 mb-5 text-sm opacity-70">{t('account.registerIntro')}</p>
      <form onSubmit={revealErrorsOnSubmit(submit)} noValidate>
        <FieldInput
          id="register-name"
          autoComplete="name"
          label={t('order.name')}
          value={name.value}
          onChange={name.onChange}
          onBlur={name.onBlur}
          error={name.error ? t(name.error) : undefined}
        />
        <FieldInput
          id="register-email"
          type="email"
          autoComplete="email"
          label={t('account.email')}
          value={email.value}
          onChange={email.onChange}
          onBlur={email.onBlur}
          error={email.error ? t(email.error) : undefined}
        />
        <PhoneField
          id="register-phone"
          label={t('account.phoneOptional')}
          value={phone.value}
          onChange={phone.onChange}
          onBlur={phone.onBlur}
          error={phone.error ? t(phone.error) : undefined}
        />
        <FieldInput
          id="register-password"
          type="password"
          autoComplete="new-password"
          label={t('account.password')}
          hint={t('account.passwordHint')}
          value={password.value}
          onChange={password.onChange}
          onBlur={password.onBlur}
          error={password.error ? t(password.error) : undefined}
        />
        {error && <StatusMessage tone="error">{error}</StatusMessage>}
        <SubmitButton submitting={submitting}>{t('account.createAccount')}</SubmitButton>
      </form>
      <SocialSignIn
        intent="signup"
        next={next}
        onSignedIn={() => navigate(next, { replace: true })}
      />
    </AuthCard>
  );
}

export function CustomerForgotPasswordPage() {
  const { t } = useTranslation();
  const email = useValidatedField(validateEmail);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (email.validateNow()) return;
    setSubmitting(true);
    setError('');
    try {
      await requestCustomerPasswordReset(email.value.trim());
      setSent(true);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard
      title={t('account.forgotPassword')}
      footer={
        <Link to="/account/login" className="tap-target text-ember hover:opacity-80">
          {t('account.backToSignIn')}
        </Link>
      }
    >
      {sent ? (
        <StatusMessage>{t('account.resetSent')}</StatusMessage>
      ) : (
        <form onSubmit={revealErrorsOnSubmit(submit)} noValidate>
          <p className="-mt-2 mb-5 text-sm opacity-70">{t('account.forgotIntro')}</p>
          <FieldInput
            id="forgot-email"
            type="email"
            autoComplete="email"
            label={t('account.email')}
            value={email.value}
            onChange={email.onChange}
            onBlur={email.onBlur}
            error={email.error ? t(email.error) : undefined}
          />
          {error && <StatusMessage tone="error">{error}</StatusMessage>}
          <SubmitButton submitting={submitting}>{t('account.sendResetLink')}</SubmitButton>
        </form>
      )}
    </AuthCard>
  );
}

// Reads the one-time token from the link, then removes it from the address
// bar so it doesn't linger in history or leak via the Referer header.
function useOneTimeToken(): string | null {
  const [searchParams, setSearchParams] = useSearchParams();
  const [token] = useState(() => searchParams.get('token'));
  useEffect(() => {
    if (searchParams.has('token')) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);
  return token;
}

export function CustomerResetPasswordPage() {
  const { t } = useTranslation();
  const token = useOneTimeToken();
  const newPassword = useValidatedField(validatePassword);
  const confirmPassword = useValidatedField(validateConfirmPassword(newPassword.value));
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if ([newPassword.validateNow(), confirmPassword.validateNow()].some(Boolean) || !token) return;
    setSubmitting(true);
    setError('');
    try {
      await resetCustomerPassword(token, newPassword.value);
      setDone(true);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard
      title={t('account.setNewPassword')}
      footer={
        <Link to="/account/login" className="tap-target text-ember hover:opacity-80">
          {t('account.backToSignIn')}
        </Link>
      }
    >
      {!token ? (
        <StatusMessage tone="error">{t('account.linkInvalid')}</StatusMessage>
      ) : done ? (
        <StatusMessage>{t('account.passwordUpdated')}</StatusMessage>
      ) : (
        <form onSubmit={revealErrorsOnSubmit(submit)} noValidate>
          <FieldInput
            id="reset-password"
            type="password"
            autoComplete="new-password"
            label={t('account.newPassword')}
            hint={t('account.passwordHint')}
            value={newPassword.value}
            onChange={newPassword.onChange}
            onBlur={newPassword.onBlur}
            error={newPassword.error ? t(newPassword.error) : undefined}
          />
          <FieldInput
            id="reset-confirm"
            type="password"
            autoComplete="new-password"
            label={t('account.confirmPassword')}
            value={confirmPassword.value}
            onChange={confirmPassword.onChange}
            onBlur={confirmPassword.onBlur}
            error={confirmPassword.error ? t(confirmPassword.error) : undefined}
          />
          {error && <StatusMessage tone="error">{error}</StatusMessage>}
          <SubmitButton submitting={submitting}>{t('account.setNewPassword')}</SubmitButton>
        </form>
      )}
    </AuthCard>
  );
}

export function VerifyEmailPage() {
  const { t } = useTranslation();
  const token = useOneTimeToken();
  const { customer, setCustomer } = useCustomer();
  const [state, setState] = useState<'working' | 'done' | 'failed'>(token ? 'working' : 'failed');
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    // The token is single-use, so make sure it's only sent once (React's
    // development double-render would otherwise spend it twice).
    if (!token || started.current) return;
    started.current = true;
    verifyEmail(token)
      .then((verified) => {
        if (customer && customer._id === verified._id) setCustomer(verified);
        setState('done');
      })
      .catch((requestError: unknown) => {
        setError(getErrorMessage(requestError));
        setState('failed');
      });
  }, [token, customer, setCustomer]);

  return (
    <AuthCard title={t('account.verifyTitle')}>
      {state === 'working' && <Loader />}
      {state === 'done' && (
        <div className="space-y-4">
          <p className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-ember" />
            {t('account.verified')}
          </p>
          <Link to={customer ? '/account' : '/account/login'} className={buttonClasses()}>
            {customer ? t('account.goToAccount') : t('account.signIn')}
          </Link>
        </div>
      )}
      {state === 'failed' && (
        <StatusMessage tone="error">{error || t('account.linkInvalid')}</StatusMessage>
      )}
    </AuthCard>
  );
}
