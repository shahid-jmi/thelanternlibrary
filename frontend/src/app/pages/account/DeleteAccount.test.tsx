import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n';

const session = vi.hoisted(() => ({ hasPassword: true, logout: vi.fn() }));
const api = vi.hoisted(() => ({ deleteMyAccount: vi.fn() }));

vi.mock('@/app/auth/CustomerContext', () => ({
  customerKeys: { all: ['customer'], me: ['customer', 'me'] },
  useCustomer: () => ({
    customer: {
      _id: 'c1',
      name: 'Mehak',
      email: 'mehak@test.com',
      phone: '',
      emailVerified: true,
      addresses: [],
      hasPassword: session.hasPassword,
      googleLinked: !session.hasPassword,
      facebookLinked: false,
    },
    logout: session.logout,
    applySession: vi.fn(),
  }),
}));
vi.mock('@/app/api/customer', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  deleteMyAccount: api.deleteMyAccount,
}));

const { default: AccountPage } = await import('@/app/pages/account/AccountPage');

const renderSecurity = () =>
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/account?tab=security']}>
          <Routes>
            <Route path="/account" element={<AccountPage />} />
            <Route path="/" element={<p>Home page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>
  );

beforeEach(async () => {
  await i18n.changeLanguage('en');
  session.hasPassword = true;
  session.logout.mockReset();
  api.deleteMyAccount.mockReset();
});

describe('deleting your own account', () => {
  it('asks for the password, deletes, signs out and goes home', async () => {
    api.deleteMyAccount.mockResolvedValue({
      emailed: true,
      ordersKept: 0,
      reviewsDeleted: 0,
      reviewsKept: 0,
    });
    const user = userEvent.setup();
    renderSecurity();

    await user.click(screen.getByRole('button', { name: 'Delete my account…' }));
    await user.type(screen.getByLabelText('Your password, to confirm'), 'reader-pass-1');
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    await waitFor(() =>
      expect(api.deleteMyAccount).toHaveBeenCalledWith({
        password: 'reader-pass-1',
        deleteReviews: true,
      })
    );
    await waitFor(() => expect(session.logout).toHaveBeenCalled());
    expect(await screen.findByText('Home page')).toBeTruthy();
  });

  it('shows why it was refused, and stays signed in', async () => {
    api.deleteMyAccount.mockRejectedValue({
      response: {
        status: 409,
        data: { message: 'You have orders still in progress (LL-1007).' },
      },
    });
    const user = userEvent.setup();
    renderSecurity();

    await user.click(screen.getByRole('button', { name: 'Delete my account…' }));
    await user.type(screen.getByLabelText('Your password, to confirm'), 'reader-pass-1');
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    expect(await screen.findByText(/orders still in progress/)).toBeTruthy();
    expect(session.logout).not.toHaveBeenCalled();
  });

  it('asks an account without a password to type its email instead', async () => {
    session.hasPassword = false;
    api.deleteMyAccount.mockResolvedValue({
      emailed: true,
      ordersKept: 0,
      reviewsDeleted: 0,
      reviewsKept: 0,
    });
    const user = userEvent.setup();
    renderSecurity();

    await user.click(screen.getByRole('button', { name: 'Delete my account…' }));
    await user.type(screen.getByLabelText('Type your email address to confirm'), 'mehak@test.com');
    await user.click(screen.getByLabelText(/Also delete my reviews/));
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    await waitFor(() =>
      expect(api.deleteMyAccount).toHaveBeenCalledWith({
        confirmEmail: 'mehak@test.com',
        deleteReviews: false,
      })
    );
  });
});
