import { afterEach, describe, expect, it } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import {
  readBlobErrorBody,
  getErrorMessage,
  isCustomerSessionExpired,
  isPasswordChangeRequired,
  isSessionExpired,
  storeRenewedCustomerToken,
} from '@/app/api/client';
import { clearToken, setToken } from '@/app/auth/authStorage';
import { clearCustomerToken, getCustomerToken, setCustomerToken } from '@/app/auth/customerStorage';

function makeAxiosError(status: number, data: unknown, url = '/admin/books'): AxiosError {
  const error = new AxiosError('Request failed', String(status));
  error.config = { url, headers: new AxiosHeaders() };
  error.response = {
    status,
    statusText: '',
    headers: {},
    config: error.config,
    data,
  };
  return error;
}

describe('isSessionExpired', () => {
  afterEach(() => clearToken());

  it('treats a 401 on a normal endpoint while logged in as an expired session', () => {
    setToken('some-token');
    expect(isSessionExpired(makeAxiosError(401, {}))).toBe(true);
  });

  it('ignores a 401 when not logged in', () => {
    expect(isSessionExpired(makeAxiosError(401, {}))).toBe(false);
  });

  it('ignores non-401 errors', () => {
    setToken('some-token');
    expect(isSessionExpired(makeAxiosError(403, {}))).toBe(false);
  });

  it.each(['/admin/auth/reset-password', '/admin/auth/change-password', '/admin/auth/login'])(
    'leaves a 401 from %s for the page to show, even while logged in',
    (url) => {
      setToken('some-token');
      expect(isSessionExpired(makeAxiosError(401, {}, url))).toBe(false);
    }
  );
});

describe('isPasswordChangeRequired', () => {
  afterEach(() => clearToken());

  it('spots the API asking a signed-in admin to set a new password', () => {
    setToken('some-token');
    expect(
      isPasswordChangeRequired(makeAxiosError(403, { code: 'PASSWORD_CHANGE_REQUIRED' }))
    ).toBe(true);
  });

  it('ignores other 403s and requests without an admin session', () => {
    setToken('some-token');
    expect(isPasswordChangeRequired(makeAxiosError(403, { message: 'Super admin' }))).toBe(false);
    clearToken();
    expect(
      isPasswordChangeRequired(makeAxiosError(403, { code: 'PASSWORD_CHANGE_REQUIRED' }))
    ).toBe(false);
  });
});

describe('isCustomerSessionExpired', () => {
  afterEach(() => {
    clearToken();
    clearCustomerToken();
  });

  it('treats a 401 from a customer endpoint while signed in as an expired session', () => {
    setCustomerToken('customer-token');
    expect(isCustomerSessionExpired(makeAxiosError(401, {}, '/customer/orders'))).toBe(true);
  });

  it('leaves sign-in and one-time-link errors for the page to show', () => {
    setCustomerToken('customer-token');
    expect(isCustomerSessionExpired(makeAxiosError(401, {}, '/customer/login'))).toBe(false);
    expect(isCustomerSessionExpired(makeAxiosError(401, {}, '/customer/verify-email'))).toBe(false);
  });

  it('keeps admin and customer sessions independent', () => {
    setToken('admin-token');
    setCustomerToken('customer-token');
    expect(isSessionExpired(makeAxiosError(401, {}, '/customer/me'))).toBe(false);
    expect(isCustomerSessionExpired(makeAxiosError(401, {}, '/admin/books'))).toBe(false);
  });
});

describe('getErrorMessage', () => {
  it('joins validation detail messages', () => {
    const error = makeAxiosError(400, {
      message: 'Validation failed',
      details: [{ msg: 'Author is required' }, { msg: 'Genre is invalid' }],
    });
    expect(getErrorMessage(error)).toBe('Author is required Genre is invalid');
  });

  it('uses the server message when there are no details', () => {
    const error = makeAxiosError(401, { message: 'Invalid credentials' });
    expect(getErrorMessage(error)).toBe('Invalid credentials');
  });

  it('uses the error message for a non-axios error', () => {
    expect(getErrorMessage(new Error('Network Error'))).toBe('Network Error');
  });

  it('gives a friendly message when no response reaches the client (offline/unreachable server)', () => {
    const error = new AxiosError('Network Error', 'ERR_NETWORK');
    error.request = {};
    expect(getErrorMessage(error)).toBe(
      'Unable to reach the server. Please check your internet connection.'
    );
  });

  it('gives a friendly message for a request timeout', () => {
    const error = new AxiosError('timeout of 10000ms exceeded', 'ECONNABORTED');
    error.request = {};
    expect(getErrorMessage(error)).toBe('The request took too long. Please try again.');
  });

  it('falls back to a generic message', () => {
    const error = makeAxiosError(500, {});
    expect(getErrorMessage(error)).toBe('Something went wrong. Please try again.');
  });
});

describe('storeRenewedCustomerToken', () => {
  afterEach(() => clearCustomerToken());

  it('swaps in the fresh week the API sends on a customer request', () => {
    setCustomerToken('old-token');
    expect(storeRenewedCustomerToken('/customer/me', 'new-token')).toBe(true);
    expect(getCustomerToken()).toBe('new-token');
  });

  it('ignores it when signed out, on other endpoints, or when absent', () => {
    expect(storeRenewedCustomerToken('/customer/me', 'new-token')).toBe(false);
    expect(getCustomerToken()).toBeNull();
    setCustomerToken('old-token');
    expect(storeRenewedCustomerToken('/admin/books', 'new-token')).toBe(false);
    expect(storeRenewedCustomerToken('/customer/me', undefined)).toBe(false);
    expect(getCustomerToken()).toBe('old-token');
  });
});

describe('readBlobErrorBody', () => {
  it("turns a download's JSON error back into a message", async () => {
    const body = new Blob([JSON.stringify({ message: 'Pick a shorter range.' })], {
      type: 'application/json; charset=utf-8',
    });
    const error = new AxiosError('fail', '413', undefined, undefined, {
      status: 413,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: body,
    });
    await readBlobErrorBody(error);
    expect(getErrorMessage(error)).toBe('Pick a shorter range.');
  });
});
