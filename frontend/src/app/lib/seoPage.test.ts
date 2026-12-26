import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequest } from '../../../functions/_middleware';
import { isAppPage } from '@/app/lib/seoPage';
import { GALLERY_SIZES, HERO_PHOTO, itemSrcSet } from '@/app/lib/imageSizes';

const SITE = 'https://shop.test';
const file = (name: string) => readFileSync(resolve(process.cwd(), name), 'utf8');
const indexHtml = file('index.html');
const env = { VITE_API_URL: 'https://api.test/api/v1', VITE_ALLOW_INDEXING: 'true' };

const open = (path: string, options: { env?: object; method?: string } = {}) =>
  onRequest({
    request: new Request(`${SITE}${path}`, { method: options.method ?? 'GET' }),
    env: { ...env, ...options.env },
    next: async () =>
      new Response(options.method === 'HEAD' ? null : indexHtml, {
        headers: { 'content-type': 'text/html; charset=utf-8', etag: '"index"' },
      }),
  });

const api = (status: number, body: unknown) => {
  const mock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', mock);
  return mock;
};

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

const postcard = {
  slug: 'dal-lake-postcard',
  name: 'Dal Lake <Postcard> $& more',
  description: 'A shikara at dusk.',
  price: 120,
  images: [{ url: 'https://img.test/a.webp' }],
  isAvailable: true,
  stockStatus: 'in_stock',
  ratingAverage: 0,
  ratingCount: 0,
  category: { name: 'Postcards', slug: 'postcards' },
};

describe('page details before the app runs', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fills in a product, once each, with its price and breadcrumbs', async () => {
    api(200, postcard);
    const response = await open('/product/dal-lake-postcard');
    expect(response.status).toBe(200);
    expect(response.headers.get('etag')).toBeNull();
    const doc = parse(await response.text());

    expect(doc.title).toBe('Dal Lake <Postcard> $& more — The Lantern Library');
    for (const selector of ['title', 'meta[name="description"]', 'meta[property="og:title"]']) {
      expect(doc.querySelectorAll(selector)).toHaveLength(1);
    }
    expect(doc.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      'A shikara at dusk.'
    );
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE}/product/dal-lake-postcard`
    );
    expect(doc.querySelector('meta[name="robots"]')).toBeNull();
    expect(doc.querySelector('#root h1')?.textContent).toBe('Dal Lake <Postcard> $& more');

    const [product, trail] = [...doc.querySelectorAll('script[type="application/ld+json"]')].map(
      (script) => JSON.parse(script.textContent ?? '')
    );
    expect(product.offers).toMatchObject({ price: 120, priceCurrency: 'INR' });
    expect(trail.itemListElement.map((crumb: { item: string }) => crumb.item)).toEqual([
      `${SITE}/`,
      `${SITE}/category/postcards`,
      `${SITE}/product/dal-lake-postcard`,
    ]);
    // The app itself still loads.
    expect(doc.querySelector('script[type="module"]')).not.toBeNull();
  });

  it('answers 404, kept out of search, for missing items and unknown addresses', async () => {
    const fetchMock = api(404, { message: 'Book not found' });
    const book = await open('/book/nope');
    expect(book.status).toBe(404);
    const doc = parse(await book.text());
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect(doc.querySelector('link[rel="canonical"]')).toBeNull();

    fetchMock.mockClear();
    expect((await open('/abc')).status).toBe(404);
    expect((await open('/abc', { method: 'HEAD' })).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never calls a page missing because the backend is down', async () => {
    api(500, {});
    const failing = await open('/book/the-alchemist');
    expect(failing.status).toBe(200);
    expect(await failing.text()).toBe(indexHtml);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('asleep')));
    expect((await open('/category/postcards')).status).toBe(200);
  });

  it('leaves private pages and the holding page alone', async () => {
    expect(await (await open('/admin/dashboard')).text()).toContain('<div id="root"></div>');
    const holding = await open('/abc', { env: { VITE_COMING_SOON: 'true' } });
    expect(holding.status).toBe(200);
    expect(await holding.text()).toBe(indexHtml);
  });

  it('says what the shop sells on the home page, and noindex until launch', async () => {
    const home = await open('/', { env: { VITE_ALLOW_INDEXING: 'false' } });
    const doc = parse(await home.text());
    expect(doc.title).toBe('The Lantern Library: Books & Keepsakes from Kashmir');
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
  });

  it('links the items on the catalog, keepsakes and category pages', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      Response.json(
        url.includes('/categories/')
          ? { slug: 'postcards', name: 'Postcards', coverImage: { url: '', key: null } }
          : url.includes('/products?')
            ? { products: [postcard] }
            : { books: [{ slug: 'the-alchemist', title: 'The Alchemist' }] }
      )
    );
    vi.stubGlobal('fetch', fetchMock);
    const links = async (path: string) =>
      [...parse(await (await open(path)).text()).querySelectorAll('#root li a')].map((a) =>
        a.getAttribute('href')
      );
    expect(await links('/catalog')).toEqual(['/book/the-alchemist']);
    expect(await links('/category/postcards')).toEqual(['/product/dal-lake-postcard']);
    expect(await links('/keepsakes')).toEqual(['/product/dal-lake-postcard']);
    expect(fetchMock.mock.calls.map(([url]) => url)).toContain(
      'https://api.test/api/v1/products?lang=en&pageSize=60&category=postcards'
    );
  });

  it('still describes the catalog when the backend is down', async () => {
    api(500, {});
    const doc = parse(await (await open('/catalog')).text());
    expect(doc.title).toBe('Books — The Lantern Library');
    expect(doc.querySelector('#root ul')).toBeNull();
  });

  it('preloads the hero photo on the home page, exactly as the app asks for it', async () => {
    const doc = parse(await (await open('/')).text());
    const preload = doc.querySelectorAll('link[rel="preload"][as="image"]');
    expect(preload).toHaveLength(1);
    expect(preload[0].getAttribute('href')).toBe(HERO_PHOTO.src);
    expect(preload[0].getAttribute('imagesrcset')).toBe(HERO_PHOTO.srcSet);
    expect(preload[0].getAttribute('imagesizes')).toBe(HERO_PHOTO.sizes);
    expect(preload[0].getAttribute('fetchpriority')).toBe('high');
  });

  it("preloads a product's main photo in the gallery's own sizes", async () => {
    const photo = { url: 'https://img.test/a.webp', thumbUrl: 'https://img.test/a-thumb.webp' };
    api(200, { ...postcard, images: [photo] });
    const doc = parse(await (await open('/product/dal-lake-postcard')).text());
    const preload = doc.querySelector('link[rel="preload"][as="image"]');
    expect(preload?.getAttribute('imagesrcset')).toBe(itemSrcSet(photo));
    expect(preload?.getAttribute('imagesizes')).toBe(GALLERY_SIZES);
  });

  it('preloads nothing on other pages, or when the API is slow or down', async () => {
    api(200, { ...postcard, images: [] });
    expect(await (await open('/product/dal-lake-postcard')).text()).not.toContain('as="image"');
    expect(await (await open('/about')).text()).not.toContain('as="image"');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('asleep')));
    const down = await open('/book/the-alchemist');
    expect(down.status).toBe(200);
    expect(await down.text()).toBe(indexHtml);
  });

  it('knows every route in the app', () => {
    const routes = [...file('src/app/App.tsx').matchAll(/path="(\/[^"]*)"/g)].map(([, path]) =>
      path.replace(/:\w+/g, 'x')
    );
    expect(routes.length).toBeGreaterThan(30);
    expect(routes.filter((path) => !isAppPage(path))).toEqual([]);
  });
});
