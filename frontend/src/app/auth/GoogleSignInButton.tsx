import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '@/app/api/client';
import { useCustomer } from '@/app/auth/CustomerContext';
import CreateAccountPrompt from '@/app/auth/CreateAccountPrompt';
import type { SignInIntent } from '@/app/api/types';
import { googleButtonClass } from '@/app/auth/socialButtonStyle';
import { cn } from '@/app/lib/cn';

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

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="h-5 w-5 shrink-0">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/**
 * Stretches Google's rendered button (fixed size, at most 400px wide) over
 * the whole of our button, so every point of what the customer sees is a
 * click on Google's real button.
 */
function fitOverTarget(target: HTMLElement, overlay: HTMLElement) {
  const rendered = overlay.firstElementChild as HTMLElement | null;
  if (!rendered || !rendered.offsetWidth || !rendered.offsetHeight) return;
  const scaleX = target.offsetWidth / rendered.offsetWidth;
  const scaleY = target.offsetHeight / rendered.offsetHeight;
  overlay.style.transform = `scale(${scaleX}, ${scaleY})`;
}

/**
 * Sign in with Google, styled like the site's other buttons. The click goes
 * to Google's own button, rendered invisibly on top: Google only hands out
 * the sign-in credential through its button or One Tap. Renders nothing when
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
  const { loginWithGoogle } = useCustomer();
  const target = useRef<HTMLDivElement>(null);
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
    let observer: ResizeObserver | null = null;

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
        const overlay = container.current;
        overlay.innerHTML = '';
        overlay.style.transform = '';
        google.accounts.id.renderButton(overlay, {
          type: 'standard',
          size: 'large',
          text: intent === 'signin' ? 'signin_with' : 'signup_with',
          shape: 'rectangular',
          width: Math.min(Math.max(target.current?.offsetWidth || 320, 200), 400),
          locale: i18n.language === 'ur' ? 'ur' : 'en',
        });
        // Google sizes its iframe after it loads, and our button changes
        // width with the page, so refit whenever either one resizes.
        const refit = () => target.current && fitOverTarget(target.current, overlay);
        observer = new ResizeObserver(refit);
        if (target.current) observer.observe(target.current);
        if (overlay.firstElementChild) observer.observe(overlay.firstElementChild);
        refit();
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(getErrorMessage(loadError));
      });

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [loginWithGoogle, intent, i18n.language]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div>
      <div
        ref={target}
        className={cn(
          'group relative overflow-hidden rounded-sm focus-within:ring-2 focus-within:ring-ember/40',
          working && 'pointer-events-none opacity-60'
        )}
      >
        <div aria-hidden="true" className={googleButtonClass}>
          <span className="-ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white">
            <GoogleLogo />
          </span>
          {intent === 'signin' ? t('account.signInWithGoogle') : t('account.signUpWithGoogle')}
        </div>
        {/* Google's real button: invisible, but it takes the click and keyboard focus. */}
        <div ref={container} className="absolute left-0 top-0 origin-top-left opacity-0" />
      </div>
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
