import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n, { loadAdminTranslations } from '@/i18n';
import { MAX_UPLOAD_TOTAL_BYTES, UPLOAD_TOO_LARGE_MESSAGE } from '@/app/lib/uploadLimit';

// The browser-side resize needs a real canvas; here the picked file is used as-is.
vi.mock('@/app/lib/prepareImageUpload', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  prepareImageForUpload: vi.fn(async (file: File) => file),
}));
// Adding a book doesn't need the list; keep the test off the network.
vi.mock('@/app/api/books', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAdminBooks: vi.fn(async () => []),
}));

// The genre and language lists the form offers (the admin manages them).
vi.mock('@/app/api/bookOptions', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAdminBookOptions: vi.fn(async () => ({
    genres: [
      {
        _id: 'genre-poetry',
        kind: 'genre',
        slug: 'poetry',
        name: { en: 'Poetry', ur: 'شاعری' },
        isActive: true,
        sortOrder: 0,
        bookCount: 0,
        createdAt: '',
        updatedAt: '',
      },
      {
        _id: 'genre-sufi-poetry',
        kind: 'genre',
        slug: 'sufi-poetry',
        name: { en: 'Sufi poetry', ur: 'صوفیانہ شاعری' },
        isActive: true,
        sortOrder: 1,
        bookCount: 0,
        createdAt: '',
        updatedAt: '',
      },
      {
        _id: 'genre-science',
        kind: 'genre',
        slug: 'science',
        name: { en: 'Science', ur: 'سائنس' },
        isActive: false,
        sortOrder: 2,
        bookCount: 0,
        createdAt: '',
        updatedAt: '',
      },
    ],
    languages: [
      {
        _id: 'language-urdu',
        kind: 'language',
        slug: 'urdu',
        name: { en: 'Urdu', ur: 'اردو' },
        isActive: true,
        sortOrder: 0,
        bookCount: 0,
        createdAt: '',
        updatedAt: '',
      },
      {
        _id: 'language-kashmiri',
        kind: 'language',
        slug: 'kashmiri',
        name: { en: 'Kashmiri', ur: 'کٲشُر' },
        isActive: true,
        sortOrder: 1,
        bookCount: 0,
        createdAt: '',
        updatedAt: '',
      },
    ],
  })),
}));

import AdminBookFormPage from '@/app/pages/AdminBookFormPage';

const photo = (bytes: number, name: string) =>
  new File([new Uint8Array(bytes)], name, { type: 'image/webp' });

const renderForm = () =>
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/admin/books/new']}>
          <Routes>
            <Route path="/admin/books/new" element={<AdminBookFormPage />} />
            <Route path="/admin/dashboard" element={<p>Dashboard</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>
  );

beforeEach(async () => {
  await i18n.changeLanguage('en');
  await loadAdminTranslations();
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('admin book form: photos over the 4 MB cap', () => {
  it('keeps everything typed and every photo, and says how to recover', async () => {
    const user = userEvent.setup();
    const { container } = renderForm();
    const field = (id: string) => container.querySelector(`#${id}`) as HTMLInputElement;

    await user.type(field('book-title-en'), 'The Alchemist');
    await user.type(field('book-author'), 'Paulo Coelho');
    await user.type(field('book-price'), '400');
    await user.type(field('book-desc-en'), 'A shepherd boy journeys to find treasure.');
    await user.selectOptions(
      field('book-genre'),
      await screen.findByRole('option', { name: 'Sufi poetry' })
    );
    await user.selectOptions(field('book-language'), 'kashmiri');

    // Five photos that each fit, but not together.
    const each = Math.ceil(MAX_UPLOAD_TOTAL_BYTES / 5) + 1024;
    const files = Array.from({ length: 5 }, (_, i) => photo(each, `photo-${i + 1}.webp`));
    await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, files);
    const removeButtons = () =>
      screen.getAllByRole('button', { name: /remove/i }).filter((b) => b.closest('li'));
    await waitFor(() => expect(removeButtons()).toHaveLength(5));

    await user.click(screen.getByRole('button', { name: i18n.t('admin.form.save') }));

    expect(await screen.findByText(UPLOAD_TOO_LARGE_MESSAGE)).toBeInTheDocument();
    expect(UPLOAD_TOO_LARGE_MESSAGE).toMatch(/fewer photos first, then edit the item/);
    // Still on the form, with nothing lost.
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
    expect(field('book-title-en')).toHaveValue('The Alchemist');
    expect(field('book-author')).toHaveValue('Paulo Coelho');
    expect(field('book-price')).toHaveValue(400);
    expect(field('book-desc-en')).toHaveValue('A shepherd boy journeys to find treasure.');
    expect(removeButtons()).toHaveLength(5);
    expect(screen.getByRole('button', { name: i18n.t('admin.form.save') })).toBeEnabled();
  });
});

describe('admin book form: genre and language', () => {
  it('offers the lists on show, and asks for both before saving', async () => {
    // Saving scrolls to the first missing field (jsdom has no scrolling).
    window.matchMedia = vi.fn(() => ({ matches: true })) as unknown as typeof window.matchMedia;
    Element.prototype.scrollIntoView = vi.fn();
    const user = userEvent.setup();
    const { container } = renderForm();
    const genre = container.querySelector('#book-genre') as HTMLSelectElement;

    await screen.findByRole('option', { name: 'Sufi poetry' });
    const genreNames = [...genre.options].map((option) => option.text);
    expect(genreNames).toEqual([i18n.t('admin.form.chooseGenre'), 'Poetry', 'Sufi poetry']);
    expect(genre).toHaveValue('');

    await user.click(screen.getByRole('button', { name: i18n.t('admin.form.save') }));
    expect(genre).toHaveAttribute('aria-invalid', 'true');
    expect(container.querySelector('#book-language')).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('admin book form: leaving with unsaved changes', () => {
  const cancel = () => screen.getByRole('button', { name: i18n.t('admin.form.cancel') });

  it('leaves at once when nothing was typed', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(cancel());
    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
  });

  it('asks first, and keeps the work on "Keep editing"', async () => {
    const user = userEvent.setup();
    const { container } = renderForm();
    const title = container.querySelector('#book-title-en') as HTMLInputElement;
    await user.type(title, 'The Alchemist');

    await user.click(cancel());
    expect(screen.getByText(i18n.t('admin.unsaved.message'))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: i18n.t('admin.unsaved.keepEditing') }));
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
    expect(title).toHaveValue('The Alchemist');

    await user.click(cancel());
    await user.click(screen.getByRole('button', { name: i18n.t('admin.unsaved.discard') }));
    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
  });

  it('names the field in a missing-value error', async () => {
    const user = userEvent.setup();
    const { container } = renderForm();
    const author = container.querySelector('#book-author') as HTMLInputElement;
    await user.click(author);
    await user.tab();
    expect(
      await screen.findByText(
        i18n.t('validation.requiredNamed', { field: i18n.t('admin.form.author') })
      )
    ).toBeInTheDocument();
  });
});
