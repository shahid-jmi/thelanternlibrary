// Cloudflare Pages middleware (functions/_middleware.ts). Kept out of
// functions/ because every file there becomes a route on Pages.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequest } from '../../../functions/_middleware';

const SITE = 'https://shop.test';
const env = { VITE_API_URL: 'https://api.test/api/v1', VITE_ALLOW_INDEXING: 'true' };

const call = (path: string, userAgent = 'Mozilla/5.0', method = 'GET') => {
  const next = vi.fn().mockResolvedValue(new Response('static site'));
  const request = new Request(`${SITE}${path}`, { method, headers: { 'user-agent': userAgent } });
  return { next, response: onRequest({ request, env, next }) };
};

describe('Cloudflare Pages middleware', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('serves robots.txt from the site settings', async () => {
    const { next, response } = call('/robots.txt');
    const body = await (await response).text();
    expect(next).not.toHaveBeenCalled();
    expect(body).toContain('Sitemap: https://shop.test/sitemap.xml');
  });

  it('builds the sitemap from the API', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ books: [], products: [], categories: [] }), { status: 200 })
      );
    vi.stubGlobal('fetch', fetchMock);
    const { response } = call('/sitemap.xml');
    const res = await response;
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/api/v1/seo/sitemap');
    expect(res.headers.get('content-type')).toContain('application/xml');
    expect(await res.text()).toContain('<loc>https://shop.test/</loc>');
  });

  it('gives link-preview bots a share card for app pages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const { next, response } = call('/catalog', 'WhatsApp/2.23.20.0');
    const html = await (await response).text();
    expect(next).not.toHaveBeenCalled();
    expect(html).toContain('<meta property="og:title" content="Books — The Lantern Library">');
  });

  it('lets bots fetch real files, and everyone else gets the site', async () => {
    const bot = call('/share-card.jpg', 'facebookexternalhit/1.1');
    expect(await (await bot.response).text()).toBe('static site');

    const person = call('/book/the-alchemist');
    expect(await (await person.response).text()).toBe('static site');

    const post = call('/sitemap.xml', 'Mozilla/5.0', 'POST');
    expect(await (await post.response).text()).toBe('static site');
  });
});
