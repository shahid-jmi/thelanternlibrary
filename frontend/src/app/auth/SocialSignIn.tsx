import { useTranslation } from 'react-i18next';
import GoogleSignInButton, { GOOGLE_CLIENT_ID } from '@/app/auth/GoogleSignInButton';
import { FACEBOOK_APP_ID, startFacebookLogin } from '@/app/auth/facebookLogin';
import type { SignInIntent } from '@/app/api/types';

function FacebookLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-current">
      <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z" />
    </svg>
  );
}

/** Facebook's own brand colour, as its guidelines ask for the login button. */
export function FacebookButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-sm bg-[#1877F2] px-4 text-sm font-medium text-white transition hover:bg-[#166FE5]"
    >
      <FacebookLogo />
      {label}
    </button>
  );
}

/**
 * The social sign-in buttons, shown below the email form. Each provider shows only
 * when its ID is configured; with neither, nothing renders.
 */
export default function SocialSignIn({
  intent,
  next,
  onSignedIn,
}: {
  intent: SignInIntent;
  next: string;
  onSignedIn: () => void;
}) {
  const { t } = useTranslation();
  if (!GOOGLE_CLIENT_ID && !FACEBOOK_APP_ID) return null;

  return (
    <div className="mt-6">
      <div className="mb-5 flex items-center gap-3 text-xs uppercase tracking-label opacity-50">
        <span className="h-px flex-1 bg-border" />
        {t('account.orContinueWith')}
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="space-y-3">
        {GOOGLE_CLIENT_ID && <GoogleSignInButton intent={intent} onSignedIn={onSignedIn} />}
        {FACEBOOK_APP_ID && (
          <FacebookButton
            label={
              intent === 'signin'
                ? t('account.signInWithFacebook')
                : t('account.signUpWithFacebook')
            }
            onClick={() => startFacebookLogin('login', next, intent)}
          />
        )}
      </div>
    </div>
  );
}
