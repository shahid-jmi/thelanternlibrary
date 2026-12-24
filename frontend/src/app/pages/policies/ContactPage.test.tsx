import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import ContactPage from './ContactPage';

const away = vi.hoisted(() => ({ until: null as string | null }));
vi.mock('@/app/queries/orders', async () => {
  const { settings: base } = await import('./testSettings');
  return { usePublicSettings: () => ({ data: { ...base, awayUntil: away.until } }) };
});
vi.mock('@/app/lib/usePageMeta', () => ({ usePageMeta: () => {} }));
// The fade-in wrapper isn't under test and needs browser APIs jsdom lacks.
vi.mock('@/app/components/Reveal', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const renderPage = () =>
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <ContactPage />
      </MemoryRouter>
    </I18nextProvider>
  );

describe('contact page', () => {
  beforeEach(async () => {
    away.until = null;
    await i18n.changeLanguage('en');
  });

  it('points to the common answers before the ways to write', () => {
    renderPage();
    expect(screen.getByRole('link', { name: /Where's my order\?/ })).toHaveAttribute(
      'href',
      '/account'
    );
    expect(screen.getByRole('link', { name: /Cancel or return/ })).toHaveAttribute(
      'href',
      '/refund-policy'
    );
    expect(screen.getByRole('link', { name: /Delivery times/ })).toHaveAttribute(
      'href',
      '/shipping-policy'
    );
  });

  it('promises a reply within a day, unless the shop is away', () => {
    const { unmount } = renderPage();
    expect(screen.getByText(/usually reply within a day/)).toBeInTheDocument();
    unmount();

    away.until = '2027-01-04T18:30:00.000Z'; // 5 January in India
    renderPage();
    expect(screen.getByText(/back on 5 January/)).toBeInTheDocument();
    expect(screen.queryByText(/usually reply within a day/)).toBeNull();
  });
});
