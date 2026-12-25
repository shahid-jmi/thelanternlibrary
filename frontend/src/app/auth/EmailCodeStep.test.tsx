import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';

const session = vi.hoisted(() => ({
  verifyCode: vi.fn(),
  register: vi.fn(),
  login: vi.fn(),
}));
const api = vi.hoisted(() => ({ resendEmailCode: vi.fn() }));

vi.mock('@/app/auth/CustomerContext', () => ({
  useCustomer: () => ({
    customer: null,
    isSignedIn: false,
    isLoading: false,
    verifyCode: session.verifyCode,
    register: session.register,
    login: session.login,
  }),
}));
vi.mock('@/app/api/customer', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  resendEmailCode: api.resendEmailCode,
}));
// The social buttons need Google's and Facebook's scripts; not under test here.
vi.mock('@/app/auth/SocialSignIn', () => ({ default: () => null }));

const { default: EmailCodeStep } = await import('@/app/auth/EmailCodeStep');
const { CustomerLoginPage, CustomerRegisterPage } =
  await import('@/app/pages/account/AccountAuthPages');

const inI18n = (ui: React.ReactNode) => <I18nextProvider i18n={i18n}>{ui}</I18nextProvider>;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  session.verifyCode.mockReset();
  session.register.mockReset();
  session.login.mockReset();
  api.resendEmailCode.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('EmailCodeStep', () => {
  it('checks the code is six digits, then confirms it (spaces and all)', async () => {
    const onVerified = vi.fn();
    session.verifyCode.mockResolvedValue({});
    const user = userEvent.setup();
    render(inI18n(<EmailCodeStep email="mehak@test.com" onVerified={onVerified} />));

    expect(screen.getByText('mehak@test.com')).toBeTruthy();
    await user.type(screen.getByLabelText('6-digit code'), '123');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(screen.getByText('Enter the 6-digit code from the email.')).toBeTruthy();
    expect(session.verifyCode).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('6-digit code'), ' 456');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(session.verifyCode).toHaveBeenCalledWith('mehak@test.com', '123456')
    );
    expect(onVerified).toHaveBeenCalled();
  });

  it("shows the server's reason for a wrong code", async () => {
    session.verifyCode.mockRejectedValue({
      response: { status: 400, data: { message: "That code isn't right." } },
    });
    const user = userEvent.setup();
    render(inI18n(<EmailCodeStep email="mehak@test.com" onVerified={vi.fn()} />));
    await user.type(screen.getByLabelText('6-digit code'), '000000');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText("That code isn't right.")).toBeTruthy();
  });

  it('offers a new code only after a minute', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(inI18n(<EmailCodeStep email="mehak@test.com" onVerified={vi.fn()} />));

    const waiting = screen.getByRole('button', { name: /Send a new code in \d+s/ });
    expect((waiting as HTMLButtonElement).disabled).toBe(true);

    // One tick a second, as the countdown runs.
    for (let second = 0; second < 61; second++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
    }
    await user.click(screen.getByRole('button', { name: 'Send a new code' }));
    expect(api.resendEmailCode).toHaveBeenCalledWith('mehak@test.com');
    expect(await screen.findByText('A new code is on its way.')).toBeTruthy();
  });
});

const renderPage = (page: React.ReactNode, path: string) =>
  render(
    inI18n(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={path} element={page} />
          <Route path="/account" element={<p>Account page</p>} />
        </Routes>
      </MemoryRouter>
    )
  );

describe('signing up and in with a code', () => {
  it('asks for the code after the sign-up form, then signs in', async () => {
    session.register.mockResolvedValue({ status: 'verify_email', email: 'mehak@test.com' });
    session.verifyCode.mockResolvedValue({});
    const user = userEvent.setup();
    renderPage(<CustomerRegisterPage />, '/account/register');

    await user.type(screen.getByLabelText('Full name'), 'Mehak');
    await user.type(screen.getByLabelText('Email'), 'mehak@test.com');
    await user.type(screen.getByLabelText('Password'), 'reader-pass-1');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Confirm your email' })).toBeTruthy();
    await user.type(screen.getByLabelText('6-digit code'), '123456');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Account page')).toBeTruthy();
  });

  it('asks for the code when an unconfirmed account signs in', async () => {
    session.login.mockResolvedValue({ status: 'verify_email', email: 'mehak@test.com' });
    const user = userEvent.setup();
    renderPage(<CustomerLoginPage />, '/account/login');

    await user.type(screen.getByLabelText('Email'), 'mehak@test.com');
    await user.type(screen.getByLabelText('Password'), 'reader-pass-1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Confirm your email' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back to sign in' })).toBeTruthy();
  });
});
