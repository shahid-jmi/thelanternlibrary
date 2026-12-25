import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { getErrorMessage } from '@/app/api/client';
import { resendEmailCode } from '@/app/api/customer';
import { useCustomer } from '@/app/auth/CustomerContext';
import StatusMessage from '@/app/components/StatusMessage';
import { FieldInput } from '@/app/components/FormField';
import { buttonClasses } from '@/app/components/ui/Button';

// A new code can be asked for a minute after the last (the server's rule too).
const RESEND_AFTER_SECONDS = 60;

/**
 * "Type the code we emailed you": the last step of signing up (with a
 * password or Facebook), and of signing in to an account whose email was
 * never confirmed. A right code confirms the email and signs in.
 */
export default function EmailCodeStep({
  email,
  onVerified,
  onBack,
  backLabel,
}: {
  email: string;
  onVerified: () => void;
  /** Back to the form, e.g. to fix a mistyped email. */
  onBack?: () => void;
  backLabel?: string;
}) {
  const { t } = useTranslation();
  const { verifyCode } = useCustomer();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  // A code has just been sent, so the wait starts now.
  const [waitSeconds, setWaitSeconds] = useState(RESEND_AFTER_SECONDS);

  useEffect(() => {
    if (waitSeconds <= 0) return;
    const timer = window.setTimeout(() => setWaitSeconds((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [waitSeconds]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const digits = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(digits)) {
      setError(t('account.codeInvalid'));
      return;
    }
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      await verifyCode(email, digits);
      onVerified();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    setResending(true);
    setError('');
    try {
      await resendEmailCode(email);
      setNotice(t('account.codeResent'));
      setWaitSeconds(RESEND_AFTER_SECONDS);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setResending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className="-mt-2 mb-1 text-sm leading-6">
        {t('account.codeSent')} <strong className="break-all font-semibold">{email}</strong>
      </p>
      <p className="mb-5 text-sm leading-6 opacity-70">{t('account.codeSpamHint')}</p>
      <FieldInput
        id="email-code"
        label={t('account.codeLabel')}
        value={code}
        onChange={(value) => setCode(value.replace(/[^\d\s]/g, '').slice(0, 7))}
        inputMode="numeric"
        autoComplete="one-time-code"
        enterKeyHint="done"
        maxLength={7}
      />
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {notice && !error && <StatusMessage>{notice}</StatusMessage>}
      <button disabled={submitting} className={buttonClasses({ className: 'mt-2 w-full' })}>
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {t('account.codeConfirm')}
      </button>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <button
          type="button"
          onClick={() => void resend()}
          disabled={waitSeconds > 0 || resending}
          className="text-ember transition hover:opacity-80 disabled:cursor-default disabled:text-current disabled:opacity-60"
        >
          {waitSeconds > 0
            ? t('account.codeResendIn', { seconds: waitSeconds })
            : t('account.codeResend')}
        </button>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="opacity-75 transition hover:opacity-100"
          >
            {backLabel ?? t('account.codeBack')}
          </button>
        )}
      </div>
    </form>
  );
}
