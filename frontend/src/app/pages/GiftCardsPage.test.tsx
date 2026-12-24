import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import GiftCardsPage from '@/app/pages/GiftCardsPage';

vi.mock('@/app/queries/orders', () => ({
  usePublicSettings: () => ({
    data: { giftCards: { sellOnline: true, minAmount: 500, maxAmount: 10000 } },
    isLoading: false,
    isSuccess: true,
  }),
}));
vi.mock('@/app/auth/CustomerContext', () => ({ useCustomer: () => ({ customer: null }) }));

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

it('fills in the card preview as the buyer types', () => {
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <GiftCardsPage />
      </MemoryRouter>
    </I18nextProvider>
  );
  expect(screen.getByText('For [their name]')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('radio', { name: '₹2,000' }));
  fireEvent.change(screen.getByLabelText('Their name (optional)'), { target: { value: 'Aisha' } });
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Bilal' } });

  // Once on the amount button, once on the card.
  expect(screen.getAllByText('₹2,000')).toHaveLength(2);
  expect(screen.getByText('For Aisha')).toBeInTheDocument();
  expect(screen.getByText('From Bilal')).toBeInTheDocument();

  // An amount outside the shop's range never shows on the card.
  fireEvent.click(screen.getByRole('radio', { name: 'Other amount' }));
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Amount' }), { target: { value: '99' } });
  expect(screen.getByText('₹ —')).toBeInTheDocument();
});

const renderPage = () =>
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <GiftCardsPage />
      </MemoryRouter>
    </I18nextProvider>
  );

it('says where the card will be emailed, beside Pay', () => {
  renderPage();
  expect(screen.getByText('Emailed to them once you pay')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Their email'), {
    target: { value: 'aisha@example.com' },
  });
  expect(screen.getByText('Emailed to aisha@example.com once you pay')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('radio', { name: /Email it to me/ }));
  expect(screen.getByText('Emailed to you once you pay')).toBeInTheDocument();
});

it('flags a mistyped email as soon as the box is left', () => {
  renderPage();
  const email = screen.getByLabelText('Their email');
  fireEvent.change(email, { target: { value: 'aisha@' } });
  expect(screen.queryByText(i18n.t('validation.emailInvalid'))).not.toBeInTheDocument();
  fireEvent.blur(email);
  expect(screen.getByText(i18n.t('validation.emailInvalid'))).toBeInTheDocument();
});
