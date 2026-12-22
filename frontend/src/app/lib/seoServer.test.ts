import { afterEach, describe, expect, it, vi } from 'vitest';
import { robotsTxt, shareHtml, shareMetaFor, sitemapXml } from '../../../api/seo';
import { escapeHtml, jsonLdScript, productJsonLd, summarize } from '@/app/lib/seoShared';

describe('summarize', () => {
  it('flattens and cuts long text at a word', () => {
    expect(summarize('  A short\n line ')).toBe('A short line');
    const long = summarize('word '.repeat(60), 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith('…')).toBe(true);
    expect(long).not.toMatch(/\s…$/);
  });
});

describe('productJsonLd', () => {
  const base = {
    name: 'The Alchemist',
    description: 'A shepherd boy.',
    slug: 'the-alchemist',
    price: 400,
    imageUrl: 'https://img.example.com/a.webp',
    isAvailable: true,
    stockStatus: 'in_stock' as const,
    ratingAverage: 0,
    ratingCount: 0,
  };

  it('describes a book with price and stock, and adds ratings once there are some', () => {
    const data = productJsonLd({ ...base, author: 'Paulo Coelho' }, 'https://x.test/book/a');
    expect(data['@type']).toEqual(['Product', 'Book']);
    expect(data.offers).toMatchObject({
      price: 400,
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
    });
    expect(data.aggregateRating).toBeUndefined();

    const rated = productJsonLd(
      { ...base, stockStatus: 'out_of_stock', ratingAverage: 4.5, ratingCount: 2 },
      'https://x.test/product/a'
    );
    expect(rated['@type']).toBe('Product');
    expect(rated.offers).toMatchObject({ availability: 'https://schema.org/OutOfStock' });
    expect(rated.aggregateRating).toMatchObject({ ratingValue: 4.5, reviewCount: 2 });
  });

  it('cannot break out of its script tag', () => {
    expect(jsonLdScript({ name: '</script><script>alert(1)' })).not.toContain('</script>');
  });
});

describe('share page', () => {
  it('escapes everything it prints', () => {
    const html = shareHtml({
      title: 'Rumi & "Friends" <b>',
      description: 'd',
      image: 'https://img.example.com/x.webp',
      url: 'https://x.test/book/rumi',
      type: 'product',
      price: 250,
    });
    expect(html).toContain(`content="${escapeHtml('Rumi & "Friends" <b>')}"`);
    expect(html).not.toContain('<b>');
    expect(html).toContain('<meta property="product:price:amount" content="250">');
  });
});

describe('shareMetaFor', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds a book card from the API, using its canonical slug', async () => {
    const env = { VITE_API_URL: 'https://api.test/api/v1/' };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          slug: 'the-alchemist',
          title: 'The Alchemist',
          author: 'Paulo Coelho',
          description: 'A shepherd boy goes looking for treasure.',
          price: 400,
          images: [{ url: 'https://img.example.com/a.webp' }],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const meta = await shareMetaFor('/book/65f0c0ffee00000000000000', 'https://shop.test', env);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.test/api/v1/books/65f0c0ffee00000000000000?lang=en'
    );
    expect(meta).toMatchObject({
      title: 'The Alchemist by Paulo Coelho — The Lantern Library',
      image: 'https://img.example.com/a.webp',
      url: 'https://shop.test/book/the-alchemist',
      type: 'product',
      price: 400,
    });
  });

  it('falls back to the shop card when the API is unreachable or the page is unknown', async () => {
    const env = { VITE_API_URL: 'https://api.test/api/v1' };
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('asleep')));

    const meta = await shareMetaFor('/book/the-alchemist', 'https://shop.test', env);
    expect(meta).toMatchObject({
      title: 'The Lantern Library: Books & Keepsakes from Kashmir',
      image: 'https://shop.test/share-card.jpg',
      url: 'https://shop.test/',
    });
    expect((await shareMetaFor('/catalog', 'https://shop.test', env)).title).toBe(
      'Books — The Lantern Library'
    );
  });
});

describe('sitemap and robots', () => {
  it('lists static pages, categories, books and products with dates', () => {
    const xml = sitemapXml('https://shop.test', {
      books: [{ slug: 'the-alchemist', updatedAt: '2026-11-02T10:00:00.000Z' }],
      products: [{ slug: 'chinar-postcard', updatedAt: '2026-10-01T00:00:00.000Z' }],
      categories: [{ slug: 'postcards', updatedAt: '2026-09-01T00:00:00.000Z' }],
    });
    expect(xml).toContain('<loc>https://shop.test/</loc>');
    expect(xml).toContain(
      '<loc>https://shop.test/book/the-alchemist</loc><lastmod>2026-11-02</lastmod>'
    );
    expect(xml).toContain('<loc>https://shop.test/product/chinar-postcard</loc>');
    expect(xml).toContain('<loc>https://shop.test/category/postcards</loc>');
    // Online sale can be switched off.
    expect(xml).not.toContain('/gift-cards');
  });

  it('keeps every crawler out unless indexing is switched on', () => {
    expect(robotsTxt('https://shop.test', false)).toBe('User-agent: *\nDisallow: /\n');
    const open = robotsTxt('https://shop.test', true);
    expect(open).toContain('Disallow: /admin');
    expect(open).toContain('Sitemap: https://shop.test/sitemap.xml');
  });
});
