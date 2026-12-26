import { api } from '@/app/api/client';
import type { AdminRole } from '@/app/api/types';

export interface LoginResult {
  token: string;
  mustChangePassword: boolean;
  admin: {
    id: string;
    email: string;
    role: AdminRole;
  };
}

export async function loginAdmin(email: string, password: string): Promise<LoginResult> {
  const { data } = await api.post<LoginResult>('/admin/auth/login', { email, password });
  return data;
}

/**
 * Ends this browser's admin session on the server (other devices stay signed
 * in). The token is passed in because the caller clears it straight after.
 * Never throws: signing out locally must work even if the API is unreachable.
 */
export async function logoutAdminSession(token: string): Promise<void> {
  await api
    .post('/admin/auth/logout', null, { headers: { Authorization: `Bearer ${token}` } })
    .catch(() => undefined);
}

// Resolves with a replacement token — changing the password invalidates
// every existing session, including the one that made this request.
export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<string> {
  const { data } = await api.post<{ token: string }>('/admin/auth/change-password', {
    currentPassword,
    newPassword,
  });
  return data.token;
}

export async function requestPasswordReset(email: string): Promise<void> {
  await api.post('/admin/auth/forgot-password', { email });
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await api.post('/admin/auth/reset-password', { token, newPassword });
}
