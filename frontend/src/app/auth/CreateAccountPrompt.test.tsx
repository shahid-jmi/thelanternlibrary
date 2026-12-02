import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import CreateAccountPrompt from '@/app/auth/CreateAccountPrompt';

const renderPrompt = (email: string | null, onConfirm = vi.fn().mockResolvedValue(undefined)) => {
  render(
    <I18nextProvider i18n={i18n}>
      <CreateAccountPrompt
        provider="google"
        name="Mehak"
        email={email}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    </I18nextProvider>
  );
  return onConfirm;
};

describe('CreateAccountPrompt', () => {
  it('names the email and creates the account with one click', async () => {
    const onConfirm = renderPrompt('mehak@gmail.com');
    expect(screen.getByText(/mehak@gmail\.com/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create account with Google' }));
    expect(onConfirm).toHaveBeenCalledWith(undefined);
  });

  it('asks for an email when the provider shared none', async () => {
    const onConfirm = renderPrompt(null);
    const create = screen.getByRole('button', { name: 'Create account with Google' });
    await userEvent.click(create);
    expect(onConfirm).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Email'), 'mehak@example.test');
    await userEvent.click(create);
    expect(onConfirm).toHaveBeenCalledWith('mehak@example.test');
  });
});
