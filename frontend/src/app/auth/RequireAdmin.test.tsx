import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, it } from 'vitest';
import { AuthProvider } from '@/app/auth/AuthContext';
import { setToken } from '@/app/auth/authStorage';
import RequireAdmin from '@/app/auth/RequireAdmin';

const tokenExpiringIn = (seconds: number) => {
  const payload = { sub: 'id-1', role: 'admin', exp: Math.floor(Date.now() / 1000) + seconds };
  return `header.${btoa(JSON.stringify(payload))}.signature`;
};

const openDashboard = () =>
  render(
    <MemoryRouter initialEntries={['/admin/dashboard']}>
      <AuthProvider>
        <Routes>
          <Route path="/admin" element={<p>login page</p>} />
          <Route element={<RequireAdmin />}>
            <Route path="/admin/dashboard" element={<p>dashboard</p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );

beforeEach(() => localStorage.clear());

it('goes straight to the login page when the saved session has expired', () => {
  setToken(tokenExpiringIn(-60));
  openDashboard();
  expect(screen.getByText('login page')).toBeInTheDocument();
  expect(screen.queryByText('dashboard')).not.toBeInTheDocument();
});

it('opens the dashboard while the session is still valid', () => {
  setToken(tokenExpiringIn(3600));
  openDashboard();
  expect(screen.getByText('dashboard')).toBeInTheDocument();
});
