import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import '@/i18n';
import NotFoundPage from '@/app/pages/NotFoundPage';

it('says the page is missing, offers a way on, and stays out of search results', () => {
  render(
    <MemoryRouter>
      <NotFoundPage heading="Book not found" />
    </MemoryRouter>
  );
  expect(screen.getByRole('heading', { name: 'Book not found' })).toBeInTheDocument();
  expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
    '/',
    '/catalog',
  ]);
  expect(document.title).toContain('Book not found');
  expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});
