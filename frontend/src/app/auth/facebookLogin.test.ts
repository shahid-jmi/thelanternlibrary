import { afterEach, describe, expect, it, vi } from 'vitest';
import { startFacebookLogin, takePendingLogin } from '@/app/auth/facebookLogin';

describe('facebookLogin', () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  const start = () => {
    const assign = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      origin: 'http://localhost:5173',
      assign,
    });
    startFacebookLogin('login', '/checkout');
    return new URL(assign.mock.calls[0]![0] as string);
  };

  it('sends the browser to Facebook with our callback and a random state', () => {
    const url = start();
    expect(url.hostname).toBe('www.facebook.com');
    expect(url.searchParams.get('redirect_uri')).toBe(
      'http://localhost:5173/account/facebook/callback'
    );
    expect(url.searchParams.get('scope')).toBe('public_profile,email');
    expect(url.searchParams.get('state')).toMatch(/^[0-9a-f]{32}$/);
  });

  it('only accepts the state this tab started, and only once', () => {
    const state = start().searchParams.get('state');
    expect(takePendingLogin('someone-elses-state')).toBeNull();

    const again = start().searchParams.get('state');
    expect(again).not.toBe(state);
    expect(takePendingLogin(again)).toMatchObject({ mode: 'login', next: '/checkout' });
    expect(takePendingLogin(again)).toBeNull();
  });
});
