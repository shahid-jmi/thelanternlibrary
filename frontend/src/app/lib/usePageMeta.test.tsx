import { render } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { pageTitle } from '@/app/lib/seoShared';
import { usePageMeta } from '@/app/lib/usePageMeta';

function Page() {
  usePageMeta({ title: 'Postcards', path: '/category/postcards', jsonLd: { name: 'new' } });
  return null;
}

function Item({ name }: { name?: string }) {
  usePageMeta({ title: name, path: '/item', pending: !name });
  return null;
}

beforeEach(() => {
  document.head.innerHTML = '';
});

it('replaces the tags the server put in the page rather than adding a second set', () => {
  document.head.innerHTML = `
    <link rel="icon" href="/favicon.svg">
    <link rel="canonical" href="https://shop.test/old" data-page-meta="">
    <script type="application/ld+json" data-page-meta="">{"name":"old"}</script>`;
  render(<Page />);

  const canonicals = document.head.querySelectorAll('link[rel="canonical"]');
  expect([...canonicals].map((link) => link.getAttribute('href'))).toEqual([
    `${window.location.origin}/category/postcards`,
  ]);
  const data = document.head.querySelectorAll('script[type="application/ld+json"]');
  expect([...data].map((script) => script.textContent)).toEqual(['{"name":"new"}']);
  expect(document.head.querySelector('link[rel="icon"]')).not.toBeNull();
});

it('keeps the details the server put in the page until the data arrives', () => {
  document.title = 'The Alchemist — The Lantern Library';
  document.head.innerHTML += `
    <link rel="canonical" href="https://shop.test/book/the-alchemist" data-page-meta="">
    <script type="application/ld+json" data-page-meta="">{"name":"server"}</script>`;
  const before = document.head.innerHTML;

  const { rerender } = render(<Item />);
  expect(document.head.innerHTML).toBe(before);

  rerender(<Item name="Postcards" />);
  expect(document.title).toBe('Postcards — The Lantern Library');
  expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  expect(document.head.querySelector('script[type="application/ld+json"]')).toBeNull();
});

it('does not leave the last item’s details up while the next one loads', () => {
  const { rerender } = render(<Item name="Postcards" />);
  rerender(<Item />);
  expect(document.title).toBe(pageTitle());
  expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
});
