import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import i18n, { loadAdminTranslations } from '@/i18n';
import AdminPager from '@/app/components/admin/AdminPager';

const renderPager = (props: { page: number; total: number; onPage?: (page: number) => void }) =>
  render(
    <I18nextProvider i18n={i18n}>
      <AdminPager pageSize={25} onPage={props.onPage ?? vi.fn()} {...props} />
    </I18nextProvider>
  );

beforeAll(async () => {
  await i18n.changeLanguage('en');
  await loadAdminTranslations();
});

describe('AdminPager', () => {
  it('is hidden when everything fits on one page', () => {
    renderPager({ page: 1, total: 25 });
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('says where you are and moves between pages', async () => {
    const onPage = vi.fn();
    renderPager({ page: 2, total: 60, onPage });
    expect(screen.getByText('Page 2 of 3 · 60 in all')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(onPage.mock.calls).toEqual([[3], [1]]);
  });

  it('stops at the ends', () => {
    renderPager({ page: 3, total: 60 });
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});
