import type { SignInIntent } from '@/app/api/types';

// "Continue with Facebook" uses Facebook's login page and a redirect back to
// /account/facebook/callback — no Facebook script runs on our pages. The
// one-time code is swapped for the customer's profile on the server, where
// the app secret lives.

export const FACEBOOK_APP_ID = import.meta.env.VITE_FACEBOOK_APP_ID || '';
export const FACEBOOK_CALLBACK_PATH = '/account/facebook/callback';
// Keep in step with GRAPH_VERSION in backend/src/common/constants/meta.ts.
const GRAPH_VERSION = 'v26.0';
const STORAGE_KEY = 'lantern-facebook-login';

export type FacebookLoginMode = 'login' | 'connect';

interface PendingLogin {
  state: string;
  mode: FacebookLoginMode;
  next: string;
  // Which page the button was on (for 'login' mode).
  intent: SignInIntent;
}

export const facebookRedirectUri = () => `${window.location.origin}${FACEBOOK_CALLBACK_PATH}`;

const randomState = () => {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
};

/** Sends the browser to Facebook's login page. */
export function startFacebookLogin(
  mode: FacebookLoginMode,
  next: string,
  intent: SignInIntent = 'signup'
): void {
  const pending: PendingLogin = { state: randomState(), mode, next, intent };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  } catch {
    // Without storage the callback can't check `state`, so it will refuse.
  }
  const url = new URL(`https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`);
  url.search = new URLSearchParams({
    client_id: FACEBOOK_APP_ID,
    redirect_uri: facebookRedirectUri(),
    state: pending.state,
    scope: 'public_profile,email',
    response_type: 'code',
  }).toString();
  window.location.assign(url.toString());
}

/**
 * Returns the login this tab started, if `state` matches it — the check that
 * stops someone tricking the browser into finishing a login they started.
 * The stored login is used up either way.
 */
export function takePendingLogin(state: string | null): PendingLogin | null {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    const pending = stored ? (JSON.parse(stored) as PendingLogin) : null;
    return pending && state && pending.state === state ? pending : null;
  } catch {
    return null;
  }
}
