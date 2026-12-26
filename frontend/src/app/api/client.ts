import type { AxiosError } from 'axios';
import axios from 'axios';
import i18n from '@/i18n';
import { clearToken, getToken, setMustChangePassword } from '@/app/auth/authStorage';
import { clearCustomerToken, getCustomerToken, setCustomerToken } from '@/app/auth/customerStorage';
import { isUploadTooLarge, UPLOAD_TOO_LARGE_MESSAGE } from '@/app/lib/uploadLimit';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
});

const ADMIN_URL = /^\/?admin\//;
// Customer account endpoints, plus placing an order (which links the order
// to the signed-in customer).
// Customer endpoints, placing an order, and paying for one (so a signed-in
// customer can pay for their own order without its private link).
const CUSTOMER_URL = /^\/?(customer\/|orders\/?$|orders\/[^/]+\/payment)/;

// Each request carries only the token it is meant for, so an admin token is
// never sent to customer endpoints or the other way round.
api.interceptors.request.use((config) => {
  const url = config.url ?? '';
  const token = ADMIN_URL.test(url)
    ? getToken()
    : CUSTOMER_URL.test(url)
      ? getCustomerToken()
      : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Photo uploads (books, products, categories, gallery): stop before sending
  // anything the API would refuse, with the same message it would give.
  // getErrorMessage shows a plain Error's message as-is.
  if (config.data instanceof FormData && isUploadTooLarge(config.data)) {
    throw new Error(UPLOAD_TOO_LARGE_MESSAGE);
  }
  return config;
});

type UnauthorizedHandler = () => void;

let onUnauthorized: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

// The auth endpoints answer a bad password or a used/expired reset link with
// 401 too — that's a message for the page to show, not a dead session.
const AUTH_ENDPOINT = /^\/?admin\/auth\//;

// A 401 while holding a token means the session expired or was revoked.
// A 401 without one (e.g. a failed login) is handled by the caller.
export function isSessionExpired(error: AxiosError): boolean {
  const url = error.config?.url ?? '';
  if (error.response?.status !== 401 || !getToken() || !ADMIN_URL.test(url)) return false;
  return !AUTH_ENDPOINT.test(url);
}

let onPasswordChangeRequired: UnauthorizedHandler | null = null;

export function setPasswordChangeRequiredHandler(handler: UnauthorizedHandler | null): void {
  onPasswordChangeRequired = handler;
}

// The API refuses every admin request except change-password while the
// admin is still on a temporary password (e.g. after a forced reset, even if
// this browser never saw the login that flagged it).
export function isPasswordChangeRequired(error: AxiosError): boolean {
  const url = error.config?.url ?? '';
  const code = (error.response?.data as { code?: unknown } | undefined)?.code;
  return (
    error.response?.status === 403 &&
    code === 'PASSWORD_CHANGE_REQUIRED' &&
    Boolean(getToken()) &&
    ADMIN_URL.test(url)
  );
}

let onCustomerUnauthorized: UnauthorizedHandler | null = null;

export function setCustomerUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onCustomerUnauthorized = handler;
}

// Sign-in, sign-up and one-time-link endpoints answer 401 for a wrong
// password or a used link — a message for the page, not an expired session.
const CUSTOMER_AUTH_ENDPOINT =
  /^\/?customer\/(login|register|google|facebook|verify-email|forgot-password|reset-password|change-password)/;

export function isCustomerSessionExpired(error: AxiosError): boolean {
  const url = error.config?.url ?? '';
  if (error.response?.status !== 401 || !getCustomerToken()) return false;
  return /^\/?customer\//.test(url) && !CUSTOMER_AUTH_ENDPOINT.test(url);
}

// Customer sessions last a week; a request made with a token over a day old
// gets a fresh one in this header (backend authenticateCustomer.ts).
export function storeRenewedCustomerToken(
  url: string,
  renewed: unknown,
  current = getCustomerToken()
): boolean {
  if (typeof renewed !== 'string' || !renewed || !current || !CUSTOMER_URL.test(url)) {
    return false;
  }
  setCustomerToken(renewed);
  return true;
}

/**
 * File downloads (CSV exports, receipts) ask for a Blob, so an error answer
 * arrives as a Blob too. Read it back into the JSON the rest of the app
 * expects, so the server's message (say, "pick a shorter range") is shown
 * instead of a generic failure.
 */
// Blob.text() where there is one; FileReader in older browsers.
const blobText = (blob: Blob): Promise<string> =>
  typeof blob.text === 'function'
    ? blob.text()
    : new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blob);
      });

export async function readBlobErrorBody(error: AxiosError): Promise<void> {
  const data = error.response?.data;
  if (!(data instanceof Blob) || !data.type.includes('json')) return;
  try {
    error.response!.data = JSON.parse(await blobText(data)) as unknown;
  } catch {
    // Not JSON after all: leave it.
  }
}

api.interceptors.response.use(
  (response) => {
    storeRenewedCustomerToken(response.config.url ?? '', response.headers['x-session-token']);
    return response;
  },
  async (error: AxiosError) => {
    await readBlobErrorBody(error);
    if (isSessionExpired(error)) {
      clearToken();
      onUnauthorized?.();
    }
    if (isPasswordChangeRequired(error)) {
      setMustChangePassword(true);
      onPasswordChangeRequired?.();
    }
    if (isCustomerSessionExpired(error)) {
      clearCustomerToken();
      onCustomerUnauthorized?.();
    }
    return Promise.reject(error);
  }
);

/** The API answered that this item doesn't exist (as opposed to a failed request). */
export const isNotFoundError = (error: unknown): boolean =>
  (error as AxiosError | null)?.response?.status === 404;

export function getErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<{ message?: string; details?: Array<{ msg: string }> }>;
  const response = axiosError.response;
  const details = response?.data?.details;
  if (Array.isArray(details) && details.length > 0) {
    return details.map((detail) => detail.msg).join(' ');
  }

  // No response reached the client at all — either the device is offline,
  // the request timed out, or the server is unreachable. Axios surfaces all
  // of these as a plain Error with no `.response`, so give a message that
  // fits the common case instead of the raw "Network Error"/timeout text.
  if (!response && axiosError.request) {
    if (axiosError.code === 'ECONNABORTED') {
      return i18n.t('error.timeout');
    }
    return i18n.t('error.network');
  }

  if (error instanceof Error && !response) return error.message;
  return response?.data?.message || i18n.t('error.generic');
}
