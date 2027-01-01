import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n';
import Footer from '@/app/components/Footer';

// The newsletter switch from admin Settings.
const newsletter = vi.hoisted(() => ({ open: false }));
vi.mock('@/app/queries/orders', () => ({
  usePublicSettings: () => ({ data: undefined }),
  useGiftCardsOnSale: () => false,
  useNewsletterOpen: () => newsletter.open,
}));
// The sign-up form fills in a signed-in customer's email; here nobody is.
vi.mock('@/app/auth/CustomerContext', () => ({ useCustomer: () => ({ customer: null }) }));

function renderFooter() {
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <Footer />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>
  );
}

describe('Footer newsletter sign-up', () => {
  it('is left out while the newsletter is switched off', () => {
    newsletter.open = false;
    renderFooter();
    expect(screen.queryByText(i18n.t('newsletter.title'))).not.toBeInTheDocument();
    expect(screen.queryByLabelText(i18n.t('newsletter.email'))).not.toBeInTheDocument();
  });

  it('shows while it is switched on', () => {
    newsletter.open = true;
    renderFooter();
    expect(screen.getByText(i18n.t('newsletter.title'))).toBeInTheDocument();
    expect(screen.getByLabelText(i18n.t('newsletter.email'))).toBeInTheDocument();
  });
});
