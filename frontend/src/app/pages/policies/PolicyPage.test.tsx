import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import i18n, { setLanguage } from '@/i18n';
import PolicyPage from './PolicyPage';
import type { PolicyKey } from './policyContent';

vi.mock('@/app/queries/orders', async () => {
  const { settings } = await import('./testSettings');
  return { usePublicSettings: () => ({ data: settings, isPending: false, isError: false }) };
});
vi.mock('@/app/lib/usePageMeta', () => ({ usePageMeta: () => {} }));

const renderPolicy = (policy: PolicyKey) =>
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <PolicyPage policy={policy} />
      </MemoryRouter>
    </I18nextProvider>
  );

describe('policy page', () => {
  afterEach(() => setLanguage('en'));

  it('gives Urdu readers a translated summary of the terms and privacy policy', async () => {
    await setLanguage('ur');
    const { unmount } = renderPolicy('terms');
    expect(screen.getByRole('heading', { name: 'مختصراً' })).toBeInTheDocument();
    expect(screen.getByText(/سری نگر کی عدالتیں/)).toBeInTheDocument();
    unmount();

    renderPolicy('privacy');
    expect(screen.getByText(/30 دن کے اندر جواب/)).toBeInTheDocument();
  });

  it('shows no summary in English, where the full text is already readable', async () => {
    await setLanguage('en');
    renderPolicy('terms');
    expect(screen.queryByRole('heading', { name: 'In short' })).toBeNull();
  });

  it('says how parcels are packed', async () => {
    await setLanguage('en');
    renderPolicy('shipping');
    expect(screen.getByRole('heading', { name: /Packing/ })).toBeInTheDocument();
    expect(screen.getByText(/we leave the price out of the parcel/)).toBeInTheDocument();
  });
});
