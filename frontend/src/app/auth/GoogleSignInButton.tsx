import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '@/app/api/client';
import { useTheme } from '@/app/theme/ThemeContext';
import { useCustomer } from '@/app/auth/CustomerContext';
import CreateAccountPrompt from '@/app/auth/CreateAccountPrompt';
import type { SignInIntent } from '@/app/api/types';

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

// The few parts of Google Identity Services this button uses.
interface GoogleIdentity {
  accounts: {
    id: {
      initialize: (config: {
        client_id: string;
        callback: (response: { credential?: string }) => void;
        ux_mode?: 'popup';
        cancel_on_tap_outside?: boolean;
      }) => void;
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let scriptPromise: Promise<GoogleIdentity> | null = null;

// Loads Google's script once per page, only on pages that show the button.
function loadGoogleIdentity(): Promise<GoogleIdentity> {
  if (window.google) return Promise.resolve(window.google);
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () =>
      window.google ? resolve(window.google) : reject(new Error('Google sign-in did not load'));
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Google sign-in could not be loaded. Check your connection.'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

// Google allows initialize() once per page; the latest mounted button's
// handler receives the credential.
let initialized = false;
let handleCredential: (credential: string) => void = () => undefined;

/**
 * Google's own "Sign in / Sign up with Google" button. Renders nothing when
 * no client ID is configured, so the site works without Google set up.
 */
export default function GoogleSignInButton({
  intent,
  onSignedIn,
}: {
  intent: SignInIntent;
  onSignedIn: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const { loginWithGoogle } = useCustomer();
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  // Signed in from the sign-in page without an account: waiting for the
  // customer to confirm. The same Google credential is reused to create it.
  const [confirm, setConfirm] = useState<{
    credential: string;
    email: string | null;
    name: string;
  } | null>(null);
  const onSignedInRef = useRef(onSignedIn);
  onSignedInRef.current = onSignedIn;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;

    handleCredential = (credential) => {
      setWorking(true);
      setError('');
      setConfirm(null);
      loginWithGoogle(credential, intent)
        .then((result) => {
          if (result.status === 'signed_in') onSignedInRef.current();
          else if (result.status === 'no_account') {
            setConfirm({ credential, email: result.email, name: result.name });
          }
        })
        .catch((requestError: unknown) => setError(getErrorMessage(requestError)))
        .finally(() => setWorking(false));
    };

    loadGoogleIdentity()
      .then((google) => {
        if (cancelled || !container.current) return;
        if (!initialized) {
          google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: (response) => {
              if (response.credential) handleCredential(response.credential);
            },
            ux_mode: 'popup',
            cancel_on_tap_outside: true,
          });
          initialized = true;
        }
        container.current.innerHTML = '';
        google.accounts.id.renderButton(container.current, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: intent === 'signin' ? 'signin_with' : 'signup_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          width: Math.min(container.current.offsetWidth || 320, 400),
          locale: i18n.language === 'ur' ? 'ur' : 'en',
        });
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(getErrorMessage(loadError));
      });

    return () => {
      cancelled = true;
    };
  }, [loginWithGoogle, intent, theme, i18n.language]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div>
      <div ref={container} className={working ? 'pointer-events-none opacity-60' : ''} />
      {working && <p className="mt-2 text-center text-sm opacity-70">{t('account.signingIn')}</p>}
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      {confirm && (
        <div className="mt-3">
          <CreateAccountPrompt
            provider="google"
            name={confirm.name}
            email={confirm.email}
            onCancel={() => setConfirm(null)}
            onConfirm={async () => {
              const result = await loginWithGoogle(confirm.credential, 'signup');
              if (result.status === 'signed_in') onSignedInRef.current();
            }}
          />
        </div>
      )}
    </div>
  );
}
