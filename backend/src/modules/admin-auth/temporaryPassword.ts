import type { AdminAttrs } from './admin.model.js';

// A password a super admin set (new admin, or a forced reset) is meant to be
// replaced at once. It stops working this long after it was set, whether or
// not it was ever used.
export const TEMPORARY_PASSWORD_TTL_MS = 72 * 60 * 60 * 1000;

export const PASSWORD_CHANGE_REQUIRED = 'PASSWORD_CHANGE_REQUIRED';

export const TEMPORARY_PASSWORD_EXPIRED_MESSAGE =
  'This temporary password has expired. Ask a super admin to reset it.';

/**
 * Whether the admin is still on a temporary password that is past its 72
 * hours. Both ways of setting one (creating the admin, a forced reset) stamp
 * passwordChangedAt, so that is when the clock starts.
 */
export const isTemporaryPasswordExpired = (
  admin: Pick<AdminAttrs, 'mustChangePassword' | 'passwordChangedAt'>,
  now = Date.now()
): boolean =>
  admin.mustChangePassword &&
  now - new Date(admin.passwordChangedAt).getTime() > TEMPORARY_PASSWORD_TTL_MS;
