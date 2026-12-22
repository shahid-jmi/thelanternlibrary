import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { usePageMeta } from '@/app/lib/usePageMeta';

function Page() {
  usePageMeta({ title: 'Postcards', path: '/category/postcards', jsonLd: { name: 'new' } });
  return null;
}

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
