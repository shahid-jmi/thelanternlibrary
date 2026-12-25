import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import { completeFacebookSignup, connectFacebook, signInWithFacebook } from '@/app/api/customer';
import type { SocialSignInResult } from '@/app/api/types';
import CreateAccountPrompt from '@/app/auth/CreateAccountPrompt';
import EmailCodeStep from '@/app/auth/EmailCodeStep';
import { useCustomer } from '@/app/auth/CustomerContext';
import { safeNext } from '@/app/auth/RequireCustomer';
import { facebookRedirectUri, takePendingLogin } from '@/app/auth/facebookLogin';
import { validateEmail } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import Loader from '@/app/components/Loader';
import { FieldInput } from '@/app/components/FormField';
import { revealErrorsOnSubmit } from '@/app/lib/scroll';
import { buttonClasses } from '@/app/components/ui/Button';

type Stage =
  | { kind: 'working' }
  | { kind: 'needs_email'; pendingToken: string; name: string; next: string }
  // Came from the sign-in page with no account: confirm before creating one.
  | {
      kind: 'no_account';
      pendingToken: string;
      name: string;
      email: string | null;
      next: string;
    }
  // The account's email still needs its code typed in.
  | { kind: 'verify_email'; email: string; next: string }
  | { kind: 'failed'; message: string; backTo: string };

/** Where Facebook's login page sends the customer back to. */
export default function FacebookCallbackPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { applySession, setCustomer } = useCustomer();
  const [stage, setStage] = useState<Stage>({ kind: 'working' });
  // Read once: the code is single-use and the address bar is cleaned below.
  const [params] = useState(() => ({
    code: searchParams.get('code'),
    state: searchParams.get('state'),
    error: searchParams.get('error'),
  }));
  const started = useRef(false);

  useEffect(() => {
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const pending = takePendingLogin(params.state);
    const backTo = pending?.mode === 'connect' ? '/account?tab=security' : '/account/login';

    if (params.error) {
      setStage({ kind: 'failed', message: t('account.facebookCancelled'), backTo });
      return;
    }
    if (!pending || !params.code) {
      setStage({ kind: 'failed', message: t('account.facebookExpired'), backTo });
      return;
    }

    const finish = (result: SocialSignInResult, next: string) => {
      if (result.status === 'verify_email') {
        setStage({ kind: 'verify_email', email: result.email, next });
        return;
      }
      if (result.status === 'no_account' && result.pendingToken) {
        setStage({
          kind: 'no_account',
          pendingToken: result.pendingToken,
          name: result.name,
          email: result.email,
          next,
        });
        return;
      }
      if (result.status === 'needs_email') {
        setStage({
          kind: 'needs_email',
          pendingToken: result.pendingToken,
          name: result.name,
          next,
        });
        return;
      }
      if (result.status === 'signed_in') {
        applySession(result);
        navigate(next, { replace: true });
      }
    };

    const run = async () => {
      if (pending.mode === 'connect') {
        const customer = await connectFacebook(params.code!, facebookRedirectUri());
        setCustomer(customer);
        navigate('/account?tab=security', { replace: true });
        return;
      }
      finish(
        await signInWithFacebook(params.code!, facebookRedirectUri(), pending.intent ?? 'signup'),
        safeNext(pending.next)
      );
    };

    run().catch((requestError: unknown) =>
      setStage({ kind: 'failed', message: getErrorMessage(requestError), backTo })
    );
  }, [params, applySession, setCustomer, navigate, t]);

  // Finishing sign-up: signed in, or (a new account) the code step.
  const afterSignup = (result: SocialSignInResult, next: string) => {
    if (result.status === 'verify_email') {
      setStage({ kind: 'verify_email', email: result.email, next });
    } else if (result.status === 'signed_in') {
      applySession(result);
      navigate(next, { replace: true });
    }
  };

  return (
    <PageFrame compact>
      <div className="mx-auto max-w-md rounded-sm border border-border bg-card p-8">
        <h1 className="mb-6 text-2xl">{t('account.continueWithFacebook')}</h1>
        {stage.kind === 'working' && <Loader label={t('account.signingIn')} />}
        {stage.kind === 'failed' && (
          <>
            <StatusMessage tone="error">{stage.message}</StatusMessage>
            <Link to={stage.backTo} className="text-sm text-ember hover:opacity-80">
              {t('account.tryAgain')}
            </Link>
          </>
        )}
        {stage.kind === 'no_account' && (
          <CreateAccountPrompt
            provider="facebook"
            name={stage.name}
            email={stage.email}
            onCancel={() => navigate('/account/login', { replace: true })}
            onConfirm={async (typedEmail) => {
              const result = await completeFacebookSignup(stage.pendingToken, typedEmail);
              afterSignup(result, stage.next);
            }}
          />
        )}
        {stage.kind === 'needs_email' && (
          <EmailStep
            name={stage.name}
            onSubmit={async (email) => {
              const result = await completeFacebookSignup(stage.pendingToken, email);
              afterSignup(result, stage.next);
            }}
          />
        )}
        {stage.kind === 'verify_email' && (
          <EmailCodeStep
            email={stage.email}
            onVerified={() => navigate(stage.next, { replace: true })}
          />
        )}
      </div>
    </PageFrame>
  );
}

function EmailStep({
  name,
  onSubmit,
}: {
  name: string;
  onSubmit: (email: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const email = useValidatedField(validateEmail);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (email.validateNow()) return;
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(email.value.trim());
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={revealErrorsOnSubmit(submit)} noValidate>
      <p className="mb-5 text-sm opacity-80">{t('account.facebookNeedsEmail', { name })}</p>
      <FieldInput
        id="facebook-email"
        type="email"
        autoComplete="email"
        label={t('account.email')}
        value={email.value}
        onChange={email.onChange}
        onBlur={email.onBlur}
        error={email.error ? t(email.error) : undefined}
      />
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      <button disabled={submitting} className={buttonClasses({ className: 'w-full' })}>
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {t('account.finishSignUp')}
      </button>
    </form>
  );
}
