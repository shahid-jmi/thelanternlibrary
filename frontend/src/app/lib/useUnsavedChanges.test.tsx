import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { useUnsavedChanges } from '@/app/lib/useUnsavedChanges';

function Editor({ dirty }: { dirty: boolean }) {
  const { dialog } = useUnsavedChanges(dirty);
  return (
    <>
      <Link to="/elsewhere">Orders</Link>
      {dialog}
    </>
  );
}

const renderEditor = (dirty: boolean) =>
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={['/edit']}>
        <Routes>
          <Route path="/edit" element={<Editor dirty={dirty} />} />
          <Route path="/elsewhere" element={<p>Elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </I18nextProvider>
  );

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

describe('useUnsavedChanges: links inside the app', () => {
  it('follows links freely when nothing changed', async () => {
    const user = userEvent.setup();
    renderEditor(false);
    await user.click(screen.getByRole('link', { name: 'Orders' }));
    expect(await screen.findByText('Elsewhere')).toBeInTheDocument();
  });

  it('stops a link while there are changes, and follows it after "Discard"', async () => {
    const user = userEvent.setup();
    renderEditor(true);
    await user.click(screen.getByRole('link', { name: 'Orders' }));
    expect(screen.queryByText('Elsewhere')).not.toBeInTheDocument();
    expect(screen.getByText(i18n.t('admin.unsaved.message'))).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: i18n.t('admin.unsaved.discard') }));
    expect(await screen.findByText('Elsewhere')).toBeInTheDocument();
  });
});
